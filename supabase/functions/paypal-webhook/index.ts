// Endpoint público (verify_jwt: false — lo llama PayPal, no un usuario logueado). Respaldo
// idempotente de paypal-capture-order / del camino a cuotas en wompi-installments-cron: esos
// caminos síncronos ya suelen marcar la compra completada, así que la mayoría de estos
// eventos llegan y no encuentran ninguna fila 'pending' que actualizar (no duplican el
// correo). Cubre el caso borde donde el capture murió a mitad del UPDATE, o donde PayPal
// resuelve la captura por otro canal.
//
// A diferencia de Wompi (checksum HMAC calculado localmente), PayPal verifica la firma con
// una llamada server-to-server a su propia API (`verify-webhook-signature`) — hay que
// hacerla ANTES de tocar cualquier fila, igual que Wompi valida su checksum antes de escribir.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { paypalRequest } from '../_shared/paypal.ts'
import { sendEmail, paymentConfirmationEmail, welcomeScheduleEmail } from '../_shared/email.ts'

const SUPABASE_URL      = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const PAYPAL_WEBHOOK_ID = Deno.env.get('PAYPAL_WEBHOOK_ID')!

const SUBSCRIPTION_DURATION_MS = 30 * 24 * 60 * 60 * 1000

async function verifySignature(req: Request, event: unknown): Promise<boolean> {
  const verification = await paypalRequest('/v1/notifications/verify-webhook-signature', 'POST', {
    transmission_id:   req.headers.get('paypal-transmission-id'),
    transmission_time: req.headers.get('paypal-transmission-time'),
    cert_url:          req.headers.get('paypal-cert-url'),
    auth_algo:         req.headers.get('paypal-auth-algo'),
    transmission_sig:  req.headers.get('paypal-transmission-sig'),
    webhook_id:        PAYPAL_WEBHOOK_ID,
    webhook_event:     event,
  })
  return verification.verification_status === 'SUCCESS'
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const event = await req.json().catch(() => null)
  if (!event?.event_type || !event?.resource) return new Response('Bad request', { status: 400 })

  let verified: boolean
  try {
    verified = await verifySignature(req, event)
  } catch (e) {
    console.error('Error verificando firma de PayPal', e)
    return new Response('Signature verification error', { status: 500 })
  }
  if (!verified) return new Response('Invalid signature', { status: 401 })

  if (event.event_type !== 'PAYMENT.CAPTURE.COMPLETED') {
    // Evento que no nos interesa resolver (aprobación, negación, disputa, etc.) — 200 igual
    // para que PayPal no reintente indefinidamente algo que no vamos a procesar.
    return new Response('OK', { status: 200 })
  }

  const resource    = event.resource
  const orderId     = resource?.supplementary_data?.related_ids?.order_id
  const captureId   = resource?.id
  const amountCents = Math.round(Number(resource?.amount?.value ?? 0) * 100)
  if (!orderId) return new Response('Missing order id', { status: 400 })

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

  // 1. Compra única de un material.
  const { data: mp, error: mpError } = await admin
    .from('material_purchases')
    .update({ status: 'completed', paypal_capture_id: captureId })
    .eq('paypal_order_id', orderId)
    .eq('status', 'pending')
    .select('id, profiles(full_name, email), materials(title)')
  if (mpError) { console.error('Error actualizando material_purchases', mpError); return new Response('Internal error', { status: 500 }) }
  if (mp && mp.length > 0) {
    const row = mp[0] as any
    if (row.profiles?.email) {
      const { subject, html } = paymentConfirmationEmail({
        studentName: row.profiles.full_name ?? 'hola', itemTitle: row.materials?.title ?? 'tu material',
        amountCents, currency: 'USD', kind: 'material',
      })
      await sendEmail(row.profiles.email, subject, html)
    }
    return new Response('OK', { status: 200 })
  }

  // 2. Clase personalizada (creada por un admin para un solo estudiante).
  const { data: cc, error: ccError } = await admin
    .from('custom_classes')
    .update({ status: 'paid', paid_at: new Date().toISOString(), paypal_capture_id: captureId })
    .eq('paypal_order_id', orderId)
    .eq('status', 'pending')
    .select('id, title, meet_link, student:profiles!custom_classes_student_id_fkey(full_name, email)')
  if (ccError) { console.error('Error actualizando custom_classes', ccError); return new Response('Internal error', { status: 500 }) }
  if (cc && cc.length > 0) {
    const row = cc[0] as any
    if (row.student?.email) {
      const { subject, html } = paymentConfirmationEmail({
        studentName: row.student.full_name ?? 'hola', itemTitle: row.title,
        amountCents, currency: 'USD', kind: 'custom_class', meetLink: row.meet_link,
      })
      await sendEmail(row.student.email, subject, html)
    }
    return new Response('OK', { status: 200 })
  }

  // 3. Suscripción de curso pagada de una sola vez (sin cuotas propias).
  const { data: sub, error: subError } = await admin
    .from('subscriptions')
    .update({
      status: 'active', paypal_capture_id: captureId,
      starts_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + SUBSCRIPTION_DURATION_MS).toISOString(),
    })
    .eq('paypal_order_id', orderId)
    .eq('status', 'pending')
    .select('id, profiles(full_name, email), courses(title, course_schedules(class_date, start_time, end_time))')
  if (subError) { console.error('Error actualizando subscriptions', subError); return new Response('Internal error', { status: 500 }) }
  if (sub && sub.length > 0) {
    const row = sub[0] as any
    if (row.profiles?.email) {
      const studentName = row.profiles.full_name ?? 'hola'
      const courseTitle = row.courses?.title ?? 'tu curso'
      const { subject, html } = paymentConfirmationEmail({
        studentName, itemTitle: courseTitle, amountCents, currency: 'USD', kind: 'course',
      })
      await sendEmail(row.profiles.email, subject, html)
      const welcome = welcomeScheduleEmail({ studentName, courseTitle, schedules: row.courses?.course_schedules ?? [] })
      await sendEmail(row.profiles.email, welcome.subject, welcome.html)
    }
    return new Response('OK', { status: 200 })
  }

  // 4. Cuota de un plan de pago propio (curso a cuotas con PayPal) — mismo patrón que la
  // sección de cuotas de wompi-webhook, solo que buscando por paypal_order_id.
  const { data: inst, error: instError } = await admin
    .from('installments')
    .update({ status: 'paid', paid_at: new Date().toISOString(), paypal_capture_id: captureId })
    .eq('paypal_order_id', orderId)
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
      const planAny      = plan as any
      const studentName  = planAny.subscriptions?.profiles?.full_name ?? 'hola'
      const courseTitle  = planAny.subscriptions?.courses?.title ?? 'tu curso'
      const studentEmail = plan.customer_email

      if (row.installment_number === 1) {
        // El vault_id ya lo guarda paypal-capture-order de forma síncrona en el camino
        // normal — este respaldo solo activa la suscripción si ese paso no llegó a correr.
        await admin.from('subscriptions')
          .update({ status: 'active', starts_at: new Date().toISOString(), expires_at: null })
          .eq('id', plan.subscription_id)

        const { subject, html } = paymentConfirmationEmail({
          studentName, itemTitle: courseTitle, amountCents, currency: 'USD', kind: 'course',
          installment: { number: 1, total: plan.installments_count, nextDueDate: null },
        })
        await sendEmail(studentEmail, subject, html)

        const welcome = welcomeScheduleEmail({
          studentName, courseTitle, schedules: planAny.subscriptions?.courses?.course_schedules ?? [],
        })
        await sendEmail(studentEmail, welcome.subject, welcome.html)
      } else {
        if (row.installment_number === plan.installments_count) {
          await admin.from('payment_plans').update({ status: 'completed' }).eq('id', row.payment_plan_id)
        }
        const { subject, html } = paymentConfirmationEmail({
          studentName, itemTitle: courseTitle, amountCents, currency: 'USD', kind: 'course',
          installment: { number: row.installment_number, total: plan.installments_count, nextDueDate: null },
        })
        await sendEmail(studentEmail, subject, html)
      }
    }

    return new Response('OK', { status: 200 })
  }

  return new Response('OK', { status: 200 })
})
