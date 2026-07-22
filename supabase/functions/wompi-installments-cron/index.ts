// Se despliega SIN verificación JWT (lo llama pg_cron vía pg_net, no un usuario) — se
// protege en su lugar con un secreto compartido en el header x-cron-secret. Corre una vez
// al día (ver migración del cron) y decide, por cada cuota vencida de un plan activo:
//   - si ya se agotaron los reintentos (5 intentos): marca la cuota `overdue`, el plan y la
//     suscripción `defaulted` (pierde acceso), y avisa por correo.
//   - si no: cobra según el proveedor del plan.
//
// A pesar del nombre (quedó de cuando solo existía Wompi), este cron cobra las cuotas de
// AMBOS proveedores — no se renombró para no tener que tocar la URL ya registrada en
// cron.job. Wompi cobra vía la Fuente de Pago guardada (`payment_source_id` + `recurrent:
// true`), sin 3D Secure ni browser_info — es un cobro iniciado por el comercio. PayPal cobra
// vía su Vault (`paypal_vault_id`): a diferencia de Wompi, la respuesta de PayPal es
// síncrona (COMPLETED o falla ahí mismo), así que esta función resuelve el resultado
// directamente en vez de esperar un webhook — paypal-webhook sigue siendo un respaldo
// idempotente por si esta función muere a mitad de camino.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail, installmentFailedEmail, planDefaultedEmail, paymentConfirmationEmail } from '../_shared/email.ts'
import { paypalRequest } from '../_shared/paypal.ts'

const CRON_SECRET       = Deno.env.get('CRON_SECRET')!
const SUPABASE_URL       = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const INTEGRITY_SECRET   = Deno.env.get('WOMPI_INTEGRITY_SECRET')!
const PRIVATE_KEY        = Deno.env.get('WOMPI_PRIVATE_KEY')!
const WOMPI_API_BASE     = Deno.env.get('WOMPI_API_BASE') ?? 'https://sandbox.wompi.co/v1'

const MAX_ATTEMPTS = 5
const STUCK_PENDING_HOURS = 24 // un intento que sigue 'pending' pasado esto se considera perdido y se reintenta

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('Unauthorized', { status: 401 })
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
  const todayIso = new Date().toISOString().slice(0, 10)
  const stuckSince = new Date(Date.now() - STUCK_PENDING_HOURS * 60 * 60 * 1000).toISOString()

  const { data: candidates, error: fetchError } = await admin
    .from('installments')
    .select(`
      id, installment_number, amount_in_cents, status, attempt_count, last_attempt_at,
      payment_plan_id,
      payment_plans!inner (
        id, status, subscription_id, payment_provider, wompi_payment_source_id, paypal_vault_id,
        customer_email, currency, installments_count,
        subscriptions ( profiles(full_name), courses(title) )
      )
    `)
    .lte('due_date', todayIso)
    .in('status', ['pending', 'failed'])
    .eq('payment_plans.status', 'active')

  if (fetchError) {
    console.error('Error consultando cuotas vencidas', fetchError)
    return new Response('Internal error', { status: 500 })
  }

  let charged = 0
  let defaulted = 0

  for (const inst of candidates ?? []) {
    const plan = (inst as any).payment_plans
    const studentName = plan.subscriptions?.profiles?.full_name ?? 'hola'
    const courseTitle  = plan.subscriptions?.courses?.title ?? 'tu curso'

    // Un intento anterior sigue 'pending' y todavía no está "atascado" — probablemente
    // esperando la resolución de wompi-webhook/paypal-webhook. No lo tocamos para no cobrar
    // dos veces.
    if (inst.status === 'pending' && inst.attempt_count > 0 && (inst.last_attempt_at ?? '') > stuckSince) {
      continue
    }

    if (inst.attempt_count >= MAX_ATTEMPTS) {
      await admin.from('installments').update({ status: 'overdue' }).eq('id', inst.id)
      await admin.from('payment_plans').update({ status: 'defaulted' }).eq('id', plan.id)
      await admin.from('subscriptions').update({ status: 'defaulted' }).eq('id', plan.subscription_id)
      const { subject, html } = planDefaultedEmail({
        studentName, courseTitle, installmentNumber: inst.installment_number, maxAttempts: MAX_ATTEMPTS,
      })
      await sendEmail(plan.customer_email, subject, html)
      defaulted++
      continue
    }

    const reference = `installment-retry-${inst.id}-${crypto.randomUUID()}`
    await admin.from('installments').update({
      payment_reference: reference,
      status: 'pending',
      attempt_count: inst.attempt_count + 1,
      last_attempt_at: new Date().toISOString(),
    }).eq('id', inst.id)

    if (plan.payment_provider === 'paypal') {
      try {
        const order = await paypalRequest('/v2/checkout/orders', 'POST', {
          intent: 'CAPTURE',
          payment_source: { token: { id: plan.paypal_vault_id, type: 'PAYMENT_METHOD_TOKEN' } },
          purchase_units: [{
            custom_id: reference,
            amount: { currency_code: plan.currency, value: (inst.amount_in_cents / 100).toFixed(2) },
          }],
        }, `create-${reference}`)
        const capture = await paypalRequest(`/v2/checkout/orders/${order.id}/capture`, 'POST', undefined, `capture-${order.id}`)
        if (capture.status !== 'COMPLETED') throw new Error('PayPal no completó el cobro')
        const captureId = (capture as any)?.purchase_units?.[0]?.payments?.captures?.[0]?.id ?? null

        await admin.from('installments').update({
          status: 'paid', paid_at: new Date().toISOString(),
          paypal_order_id: order.id, paypal_capture_id: captureId,
        }).eq('id', inst.id)

        if (inst.installment_number === plan.installments_count) {
          await admin.from('payment_plans').update({ status: 'completed' }).eq('id', plan.id)
        }
        // A diferencia de Wompi (donde el resultado real llega por wompi-webhook y ahí se
        // manda el correo), PayPal responde de forma síncrona — el correo se manda aquí
        // mismo. paypal-webhook igual puede llegar después como respaldo, pero no encontrará
        // ninguna fila 'pending' que actualizar, así que no duplica el correo.
        const { subject, html } = paymentConfirmationEmail({
          studentName, itemTitle: courseTitle,
          amountCents: inst.amount_in_cents, currency: plan.currency, kind: 'course',
          installment: { number: inst.installment_number, total: plan.installments_count, nextDueDate: null },
        })
        await sendEmail(plan.customer_email, subject, html)
        charged++
      } catch (e) {
        console.error(`Error cobrando cuota PayPal ${inst.id}`, e)
        await admin.from('installments').update({ status: 'failed' }).eq('id', inst.id)
        const { subject, html } = installmentFailedEmail({
          studentName, courseTitle, installmentNumber: inst.installment_number,
        })
        await sendEmail(plan.customer_email, subject, html)
      }
      continue
    }

    try {
      const signature = await sha256Hex(`${reference}${inst.amount_in_cents}${plan.currency}${INTEGRITY_SECRET}`)
      const res = await fetch(`${WOMPI_API_BASE}/transactions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${PRIVATE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount_in_cents: inst.amount_in_cents,
          currency: plan.currency,
          customer_email: plan.customer_email,
          reference,
          signature,
          payment_source_id: plan.wompi_payment_source_id,
          recurrent: true,
          payment_method: { installments: 1 },
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body?.error?.reason ?? 'Wompi rechazó el cobro')

      await admin.from('installments').update({ wompi_transaction_id: body.data.id }).eq('id', inst.id)
      charged++
      // El resultado real (pagada/fallida) llega por wompi-webhook, que envía la
      // confirmación o el aviso de fallo correspondiente — aquí no duplicamos ese correo.
    } catch (e) {
      // No se pudo ni crear la transacción (ej. fuente de pago inválida) — no hay nada que
      // wompi-webhook vaya a resolver, así que avisamos aquí mismo.
      console.error(`Error cobrando cuota ${inst.id}`, e)
      await admin.from('installments').update({ status: 'failed' }).eq('id', inst.id)
      const { subject, html } = installmentFailedEmail({
        studentName, courseTitle, installmentNumber: inst.installment_number,
      })
      await sendEmail(plan.customer_email, subject, html)
    }
  }

  return new Response(JSON.stringify({ evaluated: candidates?.length ?? 0, charged, defaulted }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
