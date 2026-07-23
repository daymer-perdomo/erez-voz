// Se llama desde el frontend en el callback `onApprove` de los Smart Buttons de PayPal, ya
// con la orden aprobada por el comprador. A diferencia de Wompi (token de tarjeta + 3D
// Secure asíncrono, por eso ahí SOLO el webhook manda), el capture de PayPal es una llamada
// server-to-server autenticada con nuestro propio Client Secret — su respuesta `COMPLETED`
// ya es autoritativa, no una afirmación del navegador del cliente. Por eso esta función
// puede marcar la compra completada directamente. paypal-webhook sigue existiendo como
// respaldo idempotente (por si esta función muere justo después del capture pero antes de
// terminar el UPDATE) — nunca como único camino, igual que en el flujo de Wompi.
//
// Para cursos, la orden puede ser un pago único O la cuota 1 de un plan a cuotas propias
// (paypal-create-order guarda el paypal_order_id en installments, no en subscriptions, para
// ese camino — igual que Wompi deja payment_reference en null en la suscripción). Por eso
// esta función intenta primero subscriptions y, si no encuentra nada, cae a installments.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { paypalRequest } from '../_shared/paypal.ts'
import { sendEmail, paymentConfirmationEmail, welcomeScheduleEmail } from '../_shared/email.ts'
import { corsHeadersFor } from '../_shared/cors.ts'

const SUPABASE_URL     = Deno.env.get('SUPABASE_URL')!
const ANON_KEY         = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const SUBSCRIPTION_DURATION_MS = 30 * 24 * 60 * 60 * 1000

function captureAmountCents(capture: Record<string, unknown>): number {
  const value = (capture as any)?.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value
  return Math.round(Number(value ?? 0) * 100)
}

async function sendCourseEmails(admin: ReturnType<typeof createClient>, subscriptionId: string, amountCents: number, installment?: { number: number; total: number }) {
  const { data } = await admin.from('subscriptions')
    .select('profiles(full_name, email), courses(title, course_schedules(class_date, start_time, end_time))')
    .eq('id', subscriptionId)
    .maybeSingle()
  const p = data as any
  if (!p?.profiles?.email) return
  const studentName = p.profiles.full_name ?? 'hola'
  const courseTitle = p.courses?.title ?? 'tu curso'
  const { subject, html } = paymentConfirmationEmail({
    studentName, itemTitle: courseTitle, amountCents, currency: 'USD', kind: 'course',
    ...(installment ? { installment: { ...installment, nextDueDate: null } } : {}),
  })
  await sendEmail(p.profiles.email, subject, html)
  if (!installment) {
    const welcome = welcomeScheduleEmail({ studentName, courseTitle, schedules: p.courses?.course_schedules ?? [] })
    await sendEmail(p.profiles.email, welcome.subject, welcome.html)
  }
}

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No autenticado')

    const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await callerClient.auth.getUser()
    if (authError || !user) throw new Error('No autenticado')

    const { type, orderId } = await req.json()
    if (type !== 'course' && type !== 'material' && type !== 'custom_class') throw new Error('Tipo inválido')
    if (!orderId || typeof orderId !== 'string') throw new Error('orderId inválido')

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

    // Cruzamos por paypal_order_id + el dueño real (user.id del JWT verificado), nunca
    // confiamos en itemId/orderId del cliente a secas para decidir qué marcar como pagado.
    let subRow: { id: string; status: string } | null = null
    let instRow: { id: string; status: string; payment_plan_id: string; installments_count: number; subscription_id: string } | null = null
    let customClassRow: { id: string; status: string } | null = null

    if (type === 'material') {
      const { data } = await admin.from('material_purchases').select('id, status')
        .eq('paypal_order_id', orderId).eq('user_id', user.id).maybeSingle()
      subRow = data
    } else if (type === 'custom_class') {
      const { data } = await admin.from('custom_classes').select('id, status')
        .eq('paypal_order_id', orderId).eq('student_id', user.id).maybeSingle()
      customClassRow = data
    } else {
      const { data } = await admin.from('subscriptions').select('id, status')
        .eq('paypal_order_id', orderId).eq('user_id', user.id).maybeSingle()
      subRow = data

      if (!subRow) {
        const { data: inst } = await admin.from('installments')
          .select('id, status, payment_plan_id, payment_plans!inner(subscription_id, installments_count, subscriptions!inner(user_id))')
          .eq('paypal_order_id', orderId)
          .maybeSingle()
        const plan = (inst as any)?.payment_plans
        if (inst && plan?.subscriptions?.user_id === user.id) {
          instRow = { id: inst.id, status: inst.status, payment_plan_id: inst.payment_plan_id, installments_count: plan.installments_count, subscription_id: plan.subscription_id }
        }
      }
    }

    const row = subRow ?? instRow ?? customClassRow
    if (!row) throw new Error('Orden no encontrada')

    if (row.status !== 'pending') {
      // Ya la resolvió el webhook o un capture anterior — idempotente, no es un error.
      return new Response(JSON.stringify({ status: row.status }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const capture = await paypalRequest(`/v2/checkout/orders/${orderId}/capture`, 'POST', undefined, `capture-${orderId}`)
    if (capture.status !== 'COMPLETED') throw new Error('PayPal no completó el pago')

    const captureId   = (capture as any)?.purchase_units?.[0]?.payments?.captures?.[0]?.id ?? null
    const amountCents = captureAmountCents(capture)

    if (type === 'material') {
      const { data: updated } = await admin.from('material_purchases')
        .update({ status: 'completed', paypal_capture_id: captureId })
        .eq('id', row.id).eq('status', 'pending')
        .select('id, profiles(full_name, email), materials(title)')
        .maybeSingle()

      const p = updated as any
      if (p?.profiles?.email) {
        const { subject, html } = paymentConfirmationEmail({
          studentName: p.profiles.full_name ?? 'hola', itemTitle: p.materials?.title ?? 'tu material',
          amountCents, currency: 'USD', kind: 'material',
        })
        await sendEmail(p.profiles.email, subject, html)
      }
    } else if (customClassRow) {
      const { data: updated } = await admin.from('custom_classes')
        .update({ status: 'paid', paid_at: new Date().toISOString(), paypal_capture_id: captureId })
        .eq('id', row.id).eq('status', 'pending')
        .select('id, title, meet_link, student:profiles!custom_classes_student_id_fkey(full_name, email)')
        .maybeSingle()

      const p = updated as any
      if (p?.student?.email) {
        const { subject, html } = paymentConfirmationEmail({
          studentName: p.student.full_name ?? 'hola', itemTitle: p.title,
          amountCents, currency: 'USD', kind: 'custom_class', meetLink: p.meet_link,
        })
        await sendEmail(p.student.email, subject, html)
      }
    } else if (instRow) {
      // Cuota 1 de un plan a cuotas propias — extraemos el vault_id devuelto por PayPal
      // (equivalente al payment_source_id de Wompi) para que el cron cobre las siguientes.
      const vaultId = (capture as any)?.payment_source?.paypal?.attributes?.vault?.id ?? null

      const { data: updatedInst } = await admin.from('installments')
        .update({ status: 'paid', paid_at: new Date().toISOString(), paypal_capture_id: captureId })
        .eq('id', instRow.id).eq('status', 'pending')
        .select('id')
        .maybeSingle()

      if (updatedInst) {
        if (vaultId) {
          await admin.from('payment_plans').update({ paypal_vault_id: vaultId }).eq('id', instRow.payment_plan_id)
        }
        const { data: updatedSub } = await admin.from('subscriptions')
          .update({ status: 'active', starts_at: new Date().toISOString(), expires_at: null })
          .eq('id', instRow.subscription_id).eq('status', 'pending')
          .select('id')
          .maybeSingle()
        if (updatedSub) {
          await sendCourseEmails(admin, instRow.subscription_id, amountCents, { number: 1, total: instRow.installments_count })
        }
      }
    } else {
      const { data: updated } = await admin.from('subscriptions')
        .update({
          status: 'active', paypal_capture_id: captureId,
          starts_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + SUBSCRIPTION_DURATION_MS).toISOString(),
        })
        .eq('id', row.id).eq('status', 'pending')
        .select('id')
        .maybeSingle()
      if (updated) await sendCourseEmails(admin, row.id, amountCents)
    }

    return new Response(JSON.stringify({ status: 'completed' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error inesperado'
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
  }
})
