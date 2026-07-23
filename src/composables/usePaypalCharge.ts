import { ref, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { usePurchaseResolution } from './usePurchaseResolution'

export type PaypalChargeStatus =
  | 'idle' | 'creating_order' | 'capturing' | 'processing' | 'approved' | 'declined' | 'error'

type ItemType = 'course' | 'material' | 'custom_class'

interface CreateOrderResponse {
  orderId: string
  reference: string
  // Presente solo en el camino a cuotas propias (curso): la fila que realmente cambia de
  // estado al aprobarse es la suscripción por su id, no la fila identificada por
  // paypal_order_id (esa referencia real vive en la cuota, igual que hace Wompi).
  subscriptionId?: string | null
  error?: string
}

interface CaptureOrderResponse {
  status: string
  error?: string
}

// Segundo carril de pago junto a useWompiCharge — para clientes cuya tarjeta/banco no
// soporta Wompi o están fuera de Colombia. A diferencia de Wompi (formulario propio +
// tokenización de tarjeta), PayPal exige renderizar sus propios Smart Buttons: este
// composable solo expone lo que esos botones necesitan como callbacks (`createOrder`,
// `onApprove`), no un flujo de formulario.
export function usePaypalCharge(type: ItemType) {
  const table: 'subscriptions' | 'material_purchases' | 'custom_classes' =
    type === 'course' ? 'subscriptions' : type === 'material' ? 'material_purchases' : 'custom_classes'
  const successStatus = type === 'course' ? 'active' : type === 'material' ? 'completed' : 'paid'

  const status = ref<PaypalChargeStatus>('idle')
  const error  = ref<string | null>(null)
  let lastSubscriptionId: string | null = null

  const resolution = usePurchaseResolution(table, successStatus)
  watch(resolution.status, (value) => {
    if (value === 'approved' || value === 'declined') status.value = value
  })

  async function extractFunctionError(fnError: unknown): Promise<string> {
    const context = (fnError as { context?: Response })?.context
    if (context) {
      try {
        const body = await context.clone().json()
        if (body?.error) return body.error
      } catch { /* el cuerpo no era JSON parseable, seguimos con el mensaje genérico */ }
    }
    return fnError instanceof Error ? fnError.message : 'No se pudo procesar el pago.'
  }

  // Callback `createOrder` de los Smart Buttons de PayPal — el monto SIEMPRE lo decide el
  // backend leyendo price_usd de la BD, nunca se le pasa un monto desde aquí.
  // `installmentPlan` > 1 solo aplica a cursos (cuotas propias, igual que Wompi).
  async function createOrder(itemId: string, installmentPlan = 1): Promise<string> {
    if (!supabase) throw new Error('Supabase no configurado')
    status.value = 'creating_order'
    error.value  = null
    try {
      const { data, error: fnError } = await supabase.functions.invoke<CreateOrderResponse>('paypal-create-order', {
        body: { type, itemId, installmentPlan },
      })
      if (fnError) throw new Error(await extractFunctionError(fnError))
      if (!data) throw new Error('No se pudo crear la orden de PayPal.')
      lastSubscriptionId = data.subscriptionId ?? null
      return data.orderId
    } catch (e) {
      status.value = 'error'
      error.value  = e instanceof Error ? e.message : 'No se pudo crear la orden de PayPal.'
      throw e
    }
  }

  // Callback `onApprove` de los Smart Buttons — el comprador ya aprobó el pago en la UI de
  // PayPal; esto dispara la captura server-to-server y, si es exitosa, espera (con el mismo
  // respaldo Realtime + polling que Wompi) a que la fila quede resuelta.
  async function onApprove(orderId: string) {
    if (!supabase) { status.value = 'error'; error.value = 'Supabase no configurado'; return }
    status.value = 'capturing'
    try {
      const { data, error: fnError } = await supabase.functions.invoke<CaptureOrderResponse>('paypal-capture-order', {
        body: { type, orderId },
      })
      if (fnError) throw new Error(await extractFunctionError(fnError))
      if (!data) throw new Error('No se pudo confirmar el pago con PayPal.')

      status.value = 'processing'
      // Igual que Wompi: en el camino a cuotas la fila que cambia de estado es la
      // suscripción por su id (payment_reference/paypal_order_id quedan en null ahí a
      // propósito, la referencia real vive en la cuota) — en pago único, filtramos
      // directamente por paypal_order_id.
      if (lastSubscriptionId) resolution.startWaiting('id', lastSubscriptionId)
      else resolution.startWaiting('paypal_order_id', orderId)
    } catch (e) {
      status.value = 'error'
      error.value  = e instanceof Error ? e.message : 'No se pudo confirmar el pago con PayPal.'
    }
  }

  function reset() {
    resolution.stopAll()
    status.value = 'idle'
    error.value  = null
    lastSubscriptionId = null
  }

  return { status, error, createOrder, onApprove, reset }
}
