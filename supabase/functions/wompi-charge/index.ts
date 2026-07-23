// Se ejecuta con verificación JWT normal de Supabase (el cliente llama autenticado).
// Reemplaza a wompi-init: además de la firma y la fila "pending", esta función crea la
// transacción directamente en Wompi con la llave PRIVADA (por eso vive acá y no en el
// navegador). El token de tarjeta llega ya generado por el cliente (tokenización directa
// contra Wompi con la llave pública) — el número de tarjeta/CVC nunca pasan por aquí.
//
// Cuando el curso se paga a cuotas propias de EresVoz (installmentPlan > 1, solo cursos):
// en vez de cobrar el total con el token de tarjeta, se crea una Fuente de Pago (Payment
// Source) reutilizable en Wompi y se cobra únicamente la cuota 1 contra ella. Las cuotas
// siguientes las cobra el cron wompi-installments-cron, reutilizando esa misma fuente.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  assertNoActiveOrPendingSubscription, assertMaterialNotAlreadyOwned, assertCustomClassPurchasable,
  DUPLICATE_SUBSCRIPTION_MESSAGE, assertValidInstallmentPlan, CUSTOM_CLASS_PURCHASABLE_STATUSES,
} from '../_shared/purchase-guards.ts'
import { corsHeadersFor } from '../_shared/cors.ts'

const SUPABASE_URL       = Deno.env.get('SUPABASE_URL')!
const ANON_KEY           = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_ROLE_KEY   = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const INTEGRITY_SECRET   = Deno.env.get('WOMPI_INTEGRITY_SECRET')!
const PRIVATE_KEY        = Deno.env.get('WOMPI_PRIVATE_KEY')!
const WOMPI_API_BASE     = Deno.env.get('WOMPI_API_BASE') ?? 'https://sandbox.wompi.co/v1'

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function addMonths(date: Date, months: number): string {
  const d = new Date(date.getTime())
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
}

function isDuplicateKeyError(e: unknown): boolean {
  return !!e && typeof e === 'object' && 'code' in e && (e as { code?: string }).code === '23505'
}

async function wompiRequest(path: string, body: Record<string, unknown>) {
  const res  = await fetch(`${WOMPI_API_BASE}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PRIVATE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json()
  if (!res.ok) {
    const message = json?.error?.messages
      ? JSON.stringify(json.error.messages)
      : (json?.error?.reason ?? 'Wompi rechazó la solicitud')
    throw new Error(message)
  }
  return json.data
}

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req)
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
      installmentPlan, // número de cuotas propias de EresVoz — solo válido para type === 'course'
      threeDsAuthType, // solo tiene efecto en sandbox (Wompi lo ignora en producción); úsalo
                       // para forzar un escenario de prueba (ej. "challenge_v2"), nunca en el
                       // flujo real de un usuario.
    } = await req.json()

    if (type !== 'course' && type !== 'material' && type !== 'custom_class') throw new Error('Tipo inválido')
    if (!itemId || typeof itemId !== 'string') throw new Error('itemId inválido')
    if (!cardToken || typeof cardToken !== 'string') throw new Error('Token de tarjeta inválido')
    if (!customerEmail || typeof customerEmail !== 'string') throw new Error('Email inválido')
    if (!customerName || typeof customerName !== 'string') throw new Error('Falta el nombre del titular')
    if (!acceptanceToken || !acceptPersonalAuth) {
      throw new Error('Debes aceptar los términos y el tratamiento de datos personales')
    }
    if (!browserInfo || typeof browserInfo !== 'object') {
      throw new Error('Falta información del navegador para la autenticación 3D Secure')
    }
    const installmentsNum = Math.max(1, Number(installments) || 1)
    const installmentPlanNum = Math.max(1, Number(installmentPlan) || 1)
    assertValidInstallmentPlan(installmentPlanNum)
    if (installmentPlanNum > 1 && type !== 'course') {
      throw new Error('Las cuotas propias solo aplican a cursos')
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

    // Las clases personalizadas no tienen `is_active` (no son un catálogo reutilizable, cada
    // fila es una clase puntual creada por un admin para un solo estudiante) — se leen aparte.
    let totalAmountInCents: number
    let currency: string
    if (type === 'custom_class') {
      const { data: customClass, error: ccError } = await admin
        .from('custom_classes')
        .select('id, price, currency')
        .eq('id', itemId)
        .single()
      if (ccError || !customClass) throw new Error('Clase no encontrada')
      totalAmountInCents = Math.round(Number(customClass.price) * 100)
      currency           = customClass.currency
    } else {
      const itemTable = type === 'course' ? 'courses' : 'materials'
      const { data: item, error: itemError } = await admin
        .from(itemTable)
        .select('id, price, currency, is_active')
        .eq('id', itemId)
        .eq('is_active', true)
        .single()
      if (itemError || !item) throw new Error('Recurso no encontrado')
      totalAmountInCents = Math.round(Number(item.price) * 100)
      currency           = item.currency
    }

    if (type === 'course') await assertNoActiveOrPendingSubscription(admin, user.id, itemId)
    else if (type === 'material') await assertMaterialNotAlreadyOwned(admin, user.id, itemId)
    else await assertCustomClassPurchasable(admin, user.id, itemId)

    // ── Camino simple: pago único (materiales, o curso sin cuotas) ──────────────────────
    if (installmentPlanNum === 1) {
      const reference = `${type}-${itemId}-${crypto.randomUUID()}`

      let oneTimeSubscriptionId: string | null = null
      if (type === 'course') {
        const { data: sub, error: insertError } = await admin.from('subscriptions')
          .insert({ user_id: user.id, course_id: itemId, status: 'pending', payment_reference: reference })
          .select('id')
          .single()
        if (insertError) throw new Error(isDuplicateKeyError(insertError) ? DUPLICATE_SUBSCRIPTION_MESSAGE : insertError.message)
        if (!sub) throw new Error('No se pudo iniciar la suscripción')
        oneTimeSubscriptionId = sub.id
      } else if (type === 'material') {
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
      } else {
        // La fila de custom_classes ya existe (la creó un admin) — solo le asignamos la
        // referencia de este intento de pago, nunca se inserta ni se upsertea una nueva. El
        // filtro incluye 'declined'/'error' (no solo 'pending') para permitir reintentar tras
        // un rechazo anterior con el mismo link — ver assertCustomClassPurchasable.
        const { error: updateError } = await admin.from('custom_classes')
          .update({ payment_reference: reference, payment_provider: 'wompi', status: 'pending' })
          .eq('id', itemId).in('status', CUSTOM_CLASS_PURCHASABLE_STATUSES)
        if (updateError) throw new Error(updateError.message)
      }

      const signature = await sha256Hex(`${reference}${totalAmountInCents}${currency}${INTEGRITY_SECRET}`)
      const transaction = await wompiRequest('/transactions', {
        acceptance_token:     acceptanceToken,
        accept_personal_auth: acceptPersonalAuth,
        amount_in_cents:      totalAmountInCents,
        currency,
        customer_email:       customerEmail,
        reference,
        signature,
        is_three_ds: true,
        ...(threeDsAuthType ? { three_ds_auth_type: threeDsAuthType } : {}),
        customer_data: { full_name: customerName, browser_info: browserInfo },
        payment_method: { type: 'CARD', installments: installmentsNum, token: cardToken },
      })

      const purchaseTable = type === 'course' ? 'subscriptions' : type === 'material' ? 'material_purchases' : 'custom_classes'
      await admin.from(purchaseTable)
        .update({ wompi_transaction_id: transaction.id })
        .eq('payment_reference', reference)

      return respondWithTransaction(reference, transaction, oneTimeSubscriptionId, corsHeaders)
    }

    // ── Camino a cuotas propias (solo cursos) ────────────────────────────────────────────
    const { data: subscription, error: subError } = await admin.from('subscriptions')
      .insert({ user_id: user.id, course_id: itemId, status: 'pending', payment_reference: null })
      .select('id')
      .single()
    if (subError) throw new Error(isDuplicateKeyError(subError) ? DUPLICATE_SUBSCRIPTION_MESSAGE : subError.message)
    if (!subscription) throw new Error('No se pudo iniciar la suscripción')

    // Los tokens de aceptación solo se piden una vez, al crear la fuente de pago — las
    // cuotas siguientes (cobradas por el cron) reutilizan la fuente sin volver a pedirlos.
    const paymentSource = await wompiRequest('/payment_sources', {
      type: 'CARD',
      token: cardToken,
      customer_email: customerEmail,
      acceptance_token: acceptanceToken,
      accept_personal_auth: acceptPersonalAuth,
    })

    const baseCents      = Math.floor(totalAmountInCents / installmentPlanNum)
    const remainderCents = totalAmountInCents - baseCents * installmentPlanNum

    const { data: plan, error: planError } = await admin.from('payment_plans').insert({
      subscription_id:          subscription.id,
      wompi_payment_source_id:  String(paymentSource.id),
      installments_count:       installmentPlanNum,
      installment_amount_cents: baseCents,
      customer_email:           customerEmail,
      currency,
      status: 'active',
    }).select('id').single()
    if (planError || !plan) throw new Error(planError?.message ?? 'No se pudo crear el plan de cuotas')

    const today = new Date()
    const firstReference = `installment-${itemId}-1-${crypto.randomUUID()}`
    const installmentRows = Array.from({ length: installmentPlanNum }, (_, i) => ({
      payment_plan_id:    plan.id,
      installment_number: i + 1,
      due_date:           addMonths(today, i),
      amount_in_cents:    i === installmentPlanNum - 1 ? baseCents + remainderCents : baseCents,
      status:             'pending',
      payment_reference:  i === 0 ? firstReference : null,
    }))
    const { error: installmentsError } = await admin.from('installments').insert(installmentRows)
    if (installmentsError) throw new Error(installmentsError.message)

    const firstAmount = installmentRows[0].amount_in_cents
    const signature = await sha256Hex(`${firstReference}${firstAmount}${currency}${INTEGRITY_SECRET}`)
    const transaction = await wompiRequest('/transactions', {
      amount_in_cents: firstAmount,
      currency,
      customer_email:  customerEmail,
      reference:       firstReference,
      signature,
      payment_source_id: paymentSource.id,
      recurrent: true,
      is_three_ds: true,
      ...(threeDsAuthType ? { three_ds_auth_type: threeDsAuthType } : {}),
      customer_data: { full_name: customerName, browser_info: browserInfo },
      payment_method: { installments: 1 },
    })

    await admin.from('installments')
      .update({ wompi_transaction_id: transaction.id })
      .eq('payment_reference', firstReference)

    return respondWithTransaction(firstReference, transaction, subscription.id, corsHeaders)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error inesperado'
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
  }
})

function respondWithTransaction(
  reference: string, transaction: Record<string, unknown>, subscriptionId: string | null,
  corsHeaders: Record<string, string>,
) {
  const extra = (transaction.payment_method as Record<string, unknown> | undefined)?.extra as
    Record<string, unknown> | undefined
  const auth = extra?.three_ds_auth as Record<string, unknown> | undefined
  const threeDs = auth
    ? {
        currentStep:       auth.current_step,
        currentStepStatus: auth.current_step_status,
        html:              auth.three_ds_method_data ?? null,
      }
    : null

  return new Response(
    JSON.stringify({
      reference,
      transactionId: transaction.id,
      status: transaction.status,
      threeDs,
      // Para cursos, el frontend escucha cambios en subscriptions por id (no por
      // payment_reference — en el camino a cuotas esa columna queda en null a propósito,
      // la referencia real vive en la fila de la cuota).
      subscriptionId,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )
}
