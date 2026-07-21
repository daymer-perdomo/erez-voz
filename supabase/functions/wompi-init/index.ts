// Se ejecuta con verificación JWT normal de Supabase (el cliente llama autenticado).
// Genera la firma de integridad y la fila "pending" que el webhook de wompi-webhook
// completará más tarde. El precio y la moneda siempre se leen de la base de datos —
// nunca se confía en un monto que mande el cliente.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL         = Deno.env.get('SUPABASE_URL')!
const ANON_KEY              = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_ROLE_KEY      = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const INTEGRITY_SECRET      = Deno.env.get('WOMPI_INTEGRITY_SECRET')!

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers: corsHeaders,
    })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No autenticado')

    const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await callerClient.auth.getUser()
    if (authError || !user) throw new Error('No autenticado')

    const { type, itemId } = await req.json()
    if (type !== 'course' && type !== 'material') throw new Error('Tipo inválido')
    if (!itemId || typeof itemId !== 'string') throw new Error('itemId inválido')

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

    const itemTable = type === 'course' ? 'courses' : 'materials'
    const { data: item, error: itemError } = await admin
      .from(itemTable)
      .select('id, price, currency, is_active')
      .eq('id', itemId)
      .eq('is_active', true)
      .single()
    if (itemError || !item) throw new Error('Recurso no encontrado')

    const reference     = `${type}-${itemId}-${crypto.randomUUID()}`
    const amountInCents  = Math.round(Number(item.price) * 100)
    const currency       = item.currency

    if (type === 'course') {
      const { error: insertError } = await admin.from('subscriptions').insert({
        user_id: user.id, course_id: itemId, status: 'pending', payment_reference: reference,
      })
      if (insertError) throw new Error(insertError.message)
    } else {
      // material_purchases tiene una constraint única (user_id, material_id): un reintento
      // de pago (p.ej. tras un rechazo) debe reescribir la misma fila, no insertar otra.
      const { error: upsertError } = await admin.from('material_purchases').upsert(
        {
          user_id: user.id, material_id: itemId, status: 'pending',
          payment_reference: reference, wompi_transaction_id: null,
        },
        { onConflict: 'user_id,material_id' },
      )
      if (upsertError) throw new Error(upsertError.message)
    }

    const signature = await sha256Hex(`${reference}${amountInCents}${currency}${INTEGRITY_SECRET}`)

    return new Response(
      JSON.stringify({ reference, amountInCents, currency, signature }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error inesperado'
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
  }
})
