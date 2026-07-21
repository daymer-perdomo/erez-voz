// Endpoint público (se despliega con verificación JWT deshabilitada — lo llama Wompi,
// no un usuario logueado). Es la ÚNICA fuente de verdad que puede marcar una compra,
// suscripción o cuota como completada: valida el checksum del evento contra
// WOMPI_EVENTS_SECRET antes de tocar cualquier fila. Idempotente por diseño porque Wompi
// reintenta el envío del evento (30min / 3h / 24h) si no respondemos 200 a tiempo.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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

// Best-effort: un correo que falla nunca debe tumbar el procesamiento del webhook.
async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) { console.error('RESEND_API_KEY no configurado, no se envió el correo a', to); return }
  const from = Deno.env.get('RESEND_FROM_EMAIL') ?? 'EresVoz <no-reply@eresvoz.com>'
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, html }),
    })
  } catch (e) {
    console.error('Error enviando correo', e)
  }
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
    .select('id')
  if (mpError) { console.error('Error actualizando material_purchases', mpError); return new Response('Internal error', { status: 500 }) }
  if (mp && mp.length > 0) return new Response('OK', { status: 200 })

  // 2. Suscripción de curso pagada de una sola vez (sin cuotas propias).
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
    .select('id')
  if (subError) { console.error('Error actualizando subscriptions', subError); return new Response('Internal error', { status: 500 }) }
  if (sub && sub.length > 0) return new Response('OK', { status: 200 })

  // 3. Cuota de un plan de pago propio (curso a cuotas).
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
      .select('subscription_id, installments_count')
      .eq('id', row.payment_plan_id)
      .single()

    if (plan) {
      if (row.installment_number === 1) {
        if (installmentStatus === 'paid') {
          // La cuota 1 aprobada activa la suscripción — el resto del flujo (Realtime en el
          // frontend) es idéntico al de una compra de contado.
          await admin.from('subscriptions')
            .update({ status: 'active', starts_at: new Date().toISOString(), expires_at: null })
            .eq('id', plan.subscription_id)
        } else {
          // La cuota 1 nunca aprobó: no hubo compromiso real, se cancela el plan completo.
          await admin.from('subscriptions')
            .update({ status: 'declined' })
            .eq('id', plan.subscription_id)
          await admin.from('payment_plans')
            .update({ status: 'cancelled' })
            .eq('id', row.payment_plan_id)
        }
      } else if (installmentStatus === 'paid' && row.installment_number === plan.installments_count) {
        // Última cuota pagada: el plan queda completo.
        await admin.from('payment_plans').update({ status: 'completed' }).eq('id', row.payment_plan_id)
      }
    }

    return new Response('OK', { status: 200 })
  }

  return new Response('OK', { status: 200 })
})
