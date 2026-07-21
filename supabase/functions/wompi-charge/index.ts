// Se ejecuta con verificación JWT normal de Supabase (el cliente llama autenticado).
// Reemplaza a wompi-init: además de la firma y la fila "pending", esta función crea la
// transacción directamente en Wompi con la llave PRIVADA (por eso vive acá y no en el
// navegador). El token de tarjeta llega ya generado por el cliente (tokenización directa
// contra Wompi con la llave pública) — el número de tarjeta/CVC nunca pasan por aquí.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL       = Deno.env.get('SUPABASE_URL')!
const ANON_KEY           = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_ROLE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const INTEGRITY_SECRET   = Deno.env.get('WOMPI_INTEGRITY_SECRET')!
const PRIVATE_KEY        = Deno.env.get('WOMPI_PRIVATE_KEY')!
const WOMPI_API_BASE     = Deno.env.get('WOMPI_API_BASE') ?? 'https://sandbox.wompi.co/v1'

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

    const {
      type, itemId, cardToken, customerEmail, customerName,
      acceptanceToken, acceptPersonalAuth, installments, browserInfo,
      threeDsAuthType, // solo tiene efecto en sandbox (Wompi lo ignora en producción); úsalo
                       // para forzar un escenario de prueba (ej. "challenge_v2"), nunca en el
                       // flujo real de un usuario.
    } = await req.json()

    if (type !== 'course' && type !== 'material') throw new Error('Tipo inválido')
    if (!itemId || typeof itemId !== 'string') throw new Error('itemId inválido')
    if (!cardToken || typeof cardToken !== 'string') throw new Error('Token de tarjeta inválido')
    if (!customerEmail || typeof customerEmail !== 'string') throw new Error('Email inválido')
    if (!customerName || typeof customerName !== 'string') throw new Error('Falta el nombre del titular')
    if (!acceptanceToken || !acceptPersonalAuth) {
      throw new Error('Debes aceptar los términos y el tratamiento de datos personales')
    }
    // browser_info es obligatorio siempre que is_three_ds sea true, en cualquier ambiente.
    if (!browserInfo || typeof browserInfo !== 'object') {
      throw new Error('Falta información del navegador para la autenticación 3D Secure')
    }
    const installmentsNum = Math.max(1, Number(installments) || 1)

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

    const purchaseTable = type === 'course' ? 'subscriptions' : 'material_purchases'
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

    const wompiRes = await fetch(`${WOMPI_API_BASE}/transactions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${PRIVATE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        acceptance_token:     acceptanceToken,
        accept_personal_auth: acceptPersonalAuth,
        amount_in_cents:      amountInCents,
        currency,
        customer_email:       customerEmail,
        reference,
        signature,
        is_three_ds: true,
        ...(threeDsAuthType ? { three_ds_auth_type: threeDsAuthType } : {}),
        customer_data: { full_name: customerName, browser_info: browserInfo },
        payment_method: {
          type: 'CARD',
          installments: installmentsNum,
          token: cardToken,
        },
      }),
    })

    const wompiBody = await wompiRes.json()
    if (!wompiRes.ok) {
      const message = wompiBody?.error?.messages
        ? JSON.stringify(wompiBody.error.messages)
        : (wompiBody?.error?.reason ?? 'Wompi rechazó la solicitud')
      throw new Error(message)
    }

    const transaction = wompiBody.data
    const extra       = transaction?.payment_method?.extra
    const threeDs = extra?.three_ds_auth
      ? {
          currentStep:       extra.three_ds_auth.current_step,
          currentStepStatus: extra.three_ds_auth.current_step_status,
          // El HTML llega con entidades escapadas (ej. &amp;lt;) — se decodifica en el cliente
          // antes de usarlo como srcdoc de un iframe.
          html: extra.three_ds_auth.three_ds_method_data ?? null,
        }
      : null

    // Guardamos el id de transacción desde ya (aunque el estado final sigue llegando
    // solo por wompi-webhook) para poder rastrear/soportar el pago mientras está pending.
    await admin.from(purchaseTable)
      .update({ wompi_transaction_id: transaction.id })
      .eq('payment_reference', reference)

    return new Response(
      JSON.stringify({
        reference,
        transactionId: transaction.id,
        status: transaction.status,
        threeDs,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error inesperado'
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
  }
})
