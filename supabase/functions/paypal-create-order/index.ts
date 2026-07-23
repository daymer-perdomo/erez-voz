// Segundo carril de pago junto a Wompi (ver wompi-charge), para clientes cuya tarjeta/banco
// no soporta Wompi o están fuera de Colombia. Se ejecuta con verificación JWT normal de
// Supabase. El precio SIEMPRE se lee de `price_usd` en la BD, nunca del cliente — si el
// ítem no tiene ese precio configurado por un admin, PayPal no está disponible para él.
//
// Cuando el curso se paga a cuotas propias de EresVoz (installmentPlan > 1, solo cursos):
// en vez de cobrar el total, se crea la orden 1 con `payment_source.paypal.attributes.vault`
// para que PayPal guarde un método de pago reutilizable (Vault v3) — el equivalente a la
// Fuente de Pago de Wompi. Las cuotas siguientes las cobra wompi-installments-cron,
// reutilizando ese `paypal_vault_id` (ver payment_plans).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  reserveCourseForPaypal, assertMaterialNotAlreadyOwned, assertCustomClassPurchasable,
  DUPLICATE_SUBSCRIPTION_MESSAGE, assertValidInstallmentPlan, CUSTOM_CLASS_PURCHASABLE_STATUSES,
} from '../_shared/purchase-guards.ts'
import { paypalRequest } from '../_shared/paypal.ts'
import { corsHeadersFor } from '../_shared/cors.ts'

const SUPABASE_URL     = Deno.env.get('SUPABASE_URL')!
const ANON_KEY         = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const APP_URL          = Deno.env.get('APP_URL') ?? 'https://eresvoz.online'

function isDuplicateKeyError(e: unknown): boolean {
  return !!e && typeof e === 'object' && 'code' in e && (e as { code?: string }).code === '23505'
}

function addMonths(date: Date, months: number): string {
  const d = new Date(date.getTime())
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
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

    const { type, itemId, installmentPlan } = await req.json()
    if (type !== 'course' && type !== 'material' && type !== 'custom_class') throw new Error('Tipo inválido')
    if (!itemId || typeof itemId !== 'string') throw new Error('itemId inválido')
    const installmentPlanNum = Math.max(1, Number(installmentPlan) || 1)
    assertValidInstallmentPlan(installmentPlanNum)
    if (installmentPlanNum > 1 && type !== 'course') {
      throw new Error('Las cuotas propias solo aplican a cursos')
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

    // Las clases personalizadas no tienen `is_active` (cada fila es una clase puntual creada
    // por un admin para un solo estudiante, no un catálogo reutilizable) — se leen aparte.
    let priceUsd: number | null
    if (type === 'custom_class') {
      const { data: customClass, error: ccError } = await admin
        .from('custom_classes')
        .select('id, price_usd')
        .eq('id', itemId)
        .single()
      if (ccError || !customClass) throw new Error('Clase no encontrada')
      priceUsd = customClass.price_usd
    } else {
      const itemTable = type === 'course' ? 'courses' : 'materials'
      const { data: item, error: itemError } = await admin
        .from(itemTable)
        .select('id, price_usd, is_active')
        .eq('id', itemId)
        .eq('is_active', true)
        .single()
      if (itemError || !item) throw new Error('Recurso no encontrado')
      priceUsd = item.price_usd
    }
    if (priceUsd == null) throw new Error('PayPal no está disponible para este ítem')

    if (type === 'course') await reserveCourseForPaypal(admin, user.id, itemId)
    else if (type === 'material') await assertMaterialNotAlreadyOwned(admin, user.id, itemId)
    else await assertCustomClassPurchasable(admin, user.id, itemId)

    // ── Camino simple: pago único (materiales, clases personalizadas, o curso sin cuotas) ──
    if (installmentPlanNum === 1) {
      const reference = `${type}-${itemId}-${crypto.randomUUID()}`
      const amountValue = Number(priceUsd).toFixed(2)

      if (type === 'course') {
        const { error: insertError } = await admin.from('subscriptions').insert({
          user_id: user.id, course_id: itemId, status: 'pending',
          payment_provider: 'paypal', payment_reference: reference,
        })
        if (insertError) throw new Error(isDuplicateKeyError(insertError) ? DUPLICATE_SUBSCRIPTION_MESSAGE : insertError.message)
      } else if (type === 'material') {
        // material_purchases tiene una constraint única (user_id, material_id): un reintento
        // de pago (p.ej. tras cancelar en la ventana de PayPal) debe reescribir la misma fila.
        const { error: upsertError } = await admin.from('material_purchases').upsert(
          {
            user_id: user.id, material_id: itemId, status: 'pending',
            payment_provider: 'paypal', payment_reference: reference,
            paypal_order_id: null, paypal_capture_id: null, wompi_transaction_id: null,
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
          .update({ payment_provider: 'paypal', payment_reference: reference, status: 'pending' })
          .eq('id', itemId).in('status', CUSTOM_CLASS_PURCHASABLE_STATUSES)
        if (updateError) throw new Error(updateError.message)
      }

      const order = await paypalRequest('/v2/checkout/orders', 'POST', {
        intent: 'CAPTURE',
        purchase_units: [{
          custom_id: reference,
          amount: { currency_code: 'USD', value: amountValue },
        }],
      }, `create-${reference}`)

      const purchaseTable = type === 'course' ? 'subscriptions' : type === 'material' ? 'material_purchases' : 'custom_classes'
      await admin.from(purchaseTable)
        .update({ paypal_order_id: order.id })
        .eq('payment_reference', reference)

      return new Response(JSON.stringify({ orderId: order.id, reference }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // ── Camino a cuotas propias (solo cursos) ────────────────────────────────────────────
    if (!user.email) throw new Error('Tu cuenta no tiene un email configurado')

    const { data: subscription, error: subError } = await admin.from('subscriptions').insert({
      user_id: user.id, course_id: itemId, status: 'pending',
      payment_provider: 'paypal', payment_reference: null,
    }).select('id').single()
    if (subError) throw new Error(isDuplicateKeyError(subError) ? DUPLICATE_SUBSCRIPTION_MESSAGE : subError.message)
    if (!subscription) throw new Error('No se pudo iniciar la suscripción')

    const totalAmountCents = Math.round(Number(priceUsd) * 100)
    const baseCents      = Math.floor(totalAmountCents / installmentPlanNum)
    const remainderCents = totalAmountCents - baseCents * installmentPlanNum

    const { data: plan, error: planError } = await admin.from('payment_plans').insert({
      subscription_id:          subscription.id,
      payment_provider:         'paypal',
      installments_count:       installmentPlanNum,
      installment_amount_cents: baseCents,
      customer_email:           user.email,
      currency:                 'USD',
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
    const order = await paypalRequest('/v2/checkout/orders', 'POST', {
      intent: 'CAPTURE',
      // Le pide a PayPal que guarde el método de pago aprobado por el comprador — el
      // `vault.id` que devuelve la captura es el equivalente al payment_source_id de Wompi,
      // reutilizado por wompi-installments-cron para cobrar las cuotas siguientes.
      payment_source: {
        paypal: {
          // PayPal exige return_url/cancel_url siempre que se pida vault, aunque con el
          // flujo de Smart Buttons (popup) nunca se navega realmente a ellas — la API los
          // valida igual como requisito del payment_source.
          experience_context: {
            return_url: `${APP_URL}/aula`,
            cancel_url: `${APP_URL}/cursos`,
          },
          attributes: {
            vault: { store_in_vault: 'ON_SUCCESS', usage_type: 'MERCHANT', customer_type: 'CONSUMER' },
          },
        },
      },
      purchase_units: [{
        custom_id: firstReference,
        amount: { currency_code: 'USD', value: (firstAmount / 100).toFixed(2) },
      }],
    }, `create-${firstReference}`)

    await admin.from('installments')
      .update({ paypal_order_id: order.id })
      .eq('payment_reference', firstReference)

    return new Response(JSON.stringify({ orderId: order.id, reference: firstReference, subscriptionId: subscription.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error inesperado'
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
  }
})
