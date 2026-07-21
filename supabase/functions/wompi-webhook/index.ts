// Endpoint público (se despliega con verificación JWT deshabilitada — lo llama Wompi,
// no un usuario logueado). Es la ÚNICA fuente de verdad que puede marcar una compra o
// suscripción como completada: valida el checksum del evento contra WOMPI_EVENTS_SECRET
// antes de tocar cualquier fila. Idempotente por diseño porque Wompi reintenta el envío
// del evento (30min / 3h / 24h) si no respondemos 200 a tiempo.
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

  // La reference es única entre ambas tablas, así que solo una hará match.
  for (const table of ['material_purchases', 'subscriptions'] as const) {
    const isSubscription = table === 'subscriptions'
    const patch: Record<string, unknown> = {
      status:               isSubscription && mappedStatus === 'completed' ? 'active' : mappedStatus,
      wompi_transaction_id: transaction.id,
    }
    if (isSubscription && mappedStatus === 'completed') {
      patch.starts_at  = new Date().toISOString()
      patch.expires_at = new Date(Date.now() + SUBSCRIPTION_DURATION_MS).toISOString()
    }

    const { data, error } = await admin
      .from(table)
      .update(patch)
      .eq('payment_reference', transaction.reference)
      .eq('status', 'pending')
      .select('id')

    if (error) {
      console.error(`Error actualizando ${table}`, error)
      return new Response('Internal error', { status: 500 })
    }
    if (data && data.length > 0) break
  }

  return new Response('OK', { status: 200 })
})
