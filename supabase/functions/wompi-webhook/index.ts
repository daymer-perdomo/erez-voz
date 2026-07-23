// Endpoint público (se despliega con verificación JWT deshabilitada — lo llama Wompi,
// no un usuario logueado). Es la ÚNICA fuente de verdad que puede marcar una compra,
// suscripción o cuota como completada: valida el checksum del evento contra
// WOMPI_EVENTS_SECRET antes de tocar cualquier fila. Idempotente por diseño porque Wompi
// reintenta el envío del evento (30min / 3h / 24h) si no respondemos 200 a tiempo.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  sendEmail, paymentConfirmationEmail, welcomeScheduleEmail,
  firstInstallmentFailedEmail, installmentFailedEmail,
} from '../_shared/email.ts'

const EVENTS_SECRET     = Deno.env.get('WOMPI_EVENTS_SECRET')!
const SUPABASE_URL       = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const SUBSCRIPTION_DURATION_MS = 30 * 24 * 60 * 60 * 1000

function getByPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce((acc: any, key) => acc?.[key], obj)
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

const WOMPI_TO_INTERNAL_STATUS: Record<string, string> = {
  APPROVED: 'completed',
  DECLINED: 'declined',
  VOIDED:   'declined',
  ERROR:    'error',
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const body = await req.json().catch(() => null)
  if (!body?.signature?.checksum || !Array.isArray(body.signature.properties)) {
    return new Response('Bad request', { status: 400 })
  }

  const concatenated =
    body.signature.properties.map((path: string) => getByPath(body.data, path)).join('') +
    body.timestamp +
    EVENTS_SECRET

  const expectedChecksum = await sha256Hex(concatenated)
  if (expectedChecksum.toLowerCase() !== String(body.signature.checksum).toLowerCase()) {
    return new Response('Invalid signature', { status: 401 })
  }

  const transaction = body?.data?.transaction
  if (!transaction?.reference || !transaction?.status) {
    return new Response('Missing transaction data', { status: 400 })
  }

  const mappedStatus = WOMPI_TO_INTERNAL_STATUS[transaction.status] ?? 'error'
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

  // 1. Compra única de un material.
  const { data: mp, error: mpError } = await admin
    .from('material_purchases')
    .update({ status: mappedStatus, wompi_transaction_id: transaction.id })
    .eq('payment_reference', transaction.reference)
    .eq('status', 'pending')
    .select('id, profiles(full_name, email), materials(title)')
  if (mpError) { console.error('Error actualizando material_purchases', mpError); return new Response('Internal error', { status: 500 }) }
  if (mp && mp.length > 0) {
    const row = mp[0] as any
    if (mappedStatus === 'completed' && row.profiles?.email) {
      const { subject, html } = paymentConfirmationEmail({
        studentName: row.profiles.full_name ?? 'hola',
        itemTitle:   row.materials?.title ?? 'tu material',
        amountCents: transaction.amount_in_cents ?? 0,
        currency:    transaction.currency ?? 'COP',
        kind: 'material',
      })
      await sendEmail(row.profiles.email, subject, html)
    }
    return new Response('OK', { status: 200 })
  }

  // 2. Clase personalizada (creada por un admin para un solo estudiante). A diferencia de
  // subscriptions/material_purchases (donde cada intento de pago puede ser una fila nueva),
  // acá hay UN solo link/fila reutilizable — si Wompi la rechaza, el status pasa a
  // 'declined' (para que el frontend detecte la resolución vía Realtime/polling, igual que
  // course/material), pero assertCustomClassPurchasable trata 'declined'/'error' como
  // reintentable, así el mismo link sigue sirviendo para un nuevo intento.
  const { data: cc, error: ccError } = await admin
    .from('custom_classes')
    .update({
      status: mappedStatus === 'completed' ? 'paid' : mappedStatus,
      wompi_transaction_id: transaction.id,
      ...(mappedStatus === 'completed' ? { paid_at: new Date().toISOString() } : {}),
    })
    .eq('payment_reference', transaction.reference)
    .eq('status', 'pending')
    .select('id, title, meet_link, student:profiles!custom_classes_student_id_fkey(full_name, email)')
  if (ccError) { console.error('Error actualizando custom_classes', ccError); return new Response('Internal error', { status: 500 }) }
  if (cc && cc.length > 0) {
    const row = cc[0] as any
    if (mappedStatus === 'completed' && row.student?.email) {
      const { subject, html } = paymentConfirmationEmail({
        studentName: row.student.full_name ?? 'hola',
        itemTitle:   row.title,
        amountCents: transaction.amount_in_cents ?? 0,
        currency:    transaction.currency ?? 'COP',
        kind: 'custom_class',
        meetLink: row.meet_link,
      })
      await sendEmail(row.student.email, subject, html)
    }
    return new Response('OK', { status: 200 })
  }

  // 3. Suscripción de curso pagada de una sola vez (sin cuotas propias).
  const subsPatch: Record<string, unknown> = {
    status: mappedStatus === 'completed' ? 'active' : mappedStatus,
    wompi_transaction_id: transaction.id,
  }
  if (mappedStatus === 'completed') {
    subsPatch.starts_at  = new Date().toISOString()
    subsPatch.expires_at = new Date(Date.now() + SUBSCRIPTION_DURATION_MS).toISOString()
  }
  const { data: sub, error: subError } = await admin
    .from('subscriptions')
    .update(subsPatch)
    .eq('payment_reference', transaction.reference)
    .eq('status', 'pending')
    .select('id, profiles(full_name, email), courses(title, course_schedules(class_date, start_time, end_time))')
  if (subError) { console.error('Error actualizando subscriptions', subError); return new Response('Internal error', { status: 500 }) }
  if (sub && sub.length > 0) {
    const row = sub[0] as any
    if (mappedStatus === 'completed' && row.profiles?.email) {
      const studentName = row.profiles.full_name ?? 'hola'
      const courseTitle = row.courses?.title ?? 'tu curso'
      const { subject, html } = paymentConfirmationEmail({
        studentName, itemTitle: courseTitle,
        amountCents: transaction.amount_in_cents ?? 0,
        currency: transaction.currency ?? 'COP',
        kind: 'course',
      })
      await sendEmail(row.profiles.email, subject, html)

      const welcome = welcomeScheduleEmail({
        studentName, courseTitle,
        schedules: row.courses?.course_schedules ?? [],
      })
      await sendEmail(row.profiles.email, welcome.subject, welcome.html)
    }
    return new Response('OK', { status: 200 })
  }

  // 4. Cuota de un plan de pago propio (curso a cuotas).
  const installmentStatus = mappedStatus === 'completed' ? 'paid' : 'failed'
  const instPatch: Record<string, unknown> = { status: installmentStatus, wompi_transaction_id: transaction.id }
  if (installmentStatus === 'paid') instPatch.paid_at = new Date().toISOString()

  const { data: inst, error: instError } = await admin
    .from('installments')
    .update(instPatch)
    .eq('payment_reference', transaction.reference)
    .eq('status', 'pending')
    .select('id, installment_number, payment_plan_id')
  if (instError) { console.error('Error actualizando installments', instError); return new Response('Internal error', { status: 500 }) }

  if (inst && inst.length > 0) {
    const row = inst[0]
    const { data: plan } = await admin
      .from('payment_plans')
      .select(`subscription_id, installments_count, customer_email,
        subscriptions(profiles(full_name), courses(title, course_schedules(class_date, start_time, end_time)))`)
      .eq('id', row.payment_plan_id)
      .single()

    if (plan) {
      const planAny       = plan as any
      const studentName   = planAny.subscriptions?.profiles?.full_name ?? 'hola'
      const courseTitle    = planAny.subscriptions?.courses?.title ?? 'tu curso'
      const studentEmail  = plan.customer_email

      if (row.installment_number === 1) {
        if (installmentStatus === 'paid') {
          // La cuota 1 aprobada activa la suscripción — el resto del flujo (Realtime en el
          // frontend) es idéntico al de una compra de contado.
          await admin.from('subscriptions')
            .update({ status: 'active', starts_at: new Date().toISOString(), expires_at: null })
            .eq('id', plan.subscription_id)

          const { subject, html } = paymentConfirmationEmail({
            studentName, itemTitle: courseTitle,
            amountCents: transaction.amount_in_cents ?? 0,
            currency: transaction.currency ?? 'COP',
            kind: 'course',
            installment: { number: 1, total: plan.installments_count, nextDueDate: null },
          })
          await sendEmail(studentEmail, subject, html)

          const welcome = welcomeScheduleEmail({
            studentName, courseTitle,
            schedules: planAny.subscriptions?.courses?.course_schedules ?? [],
          })
          await sendEmail(studentEmail, welcome.subject, welcome.html)
        } else {
          // La cuota 1 nunca aprobó: no hubo compromiso real, se cancela el plan completo.
          await admin.from('subscriptions')
            .update({ status: 'declined' })
            .eq('id', plan.subscription_id)
          await admin.from('payment_plans')
            .update({ status: 'cancelled' })
            .eq('id', row.payment_plan_id)

          const { subject, html } = firstInstallmentFailedEmail({ studentName, courseTitle })
          await sendEmail(studentEmail, subject, html)
        }
      } else if (installmentStatus === 'paid') {
        if (row.installment_number === plan.installments_count) {
          // Última cuota pagada: el plan queda completo.
          await admin.from('payment_plans').update({ status: 'completed' }).eq('id', row.payment_plan_id)
        }
        const { subject, html } = paymentConfirmationEmail({
          studentName, itemTitle: courseTitle,
          amountCents: transaction.amount_in_cents ?? 0,
          currency: transaction.currency ?? 'COP',
          kind: 'course',
          installment: { number: row.installment_number, total: plan.installments_count, nextDueDate: null },
        })
        await sendEmail(studentEmail, subject, html)
      } else {
        const { subject, html } = installmentFailedEmail({
          studentName, courseTitle, installmentNumber: row.installment_number,
        })
        await sendEmail(studentEmail, subject, html)
      }
    }

    return new Response('OK', { status: 200 })
  }

  return new Response('OK', { status: 200 })
})
