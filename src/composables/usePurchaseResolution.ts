import { ref } from 'vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export type ResolutionStatus = 'processing' | 'approved' | 'declined'
export type PurchaseTable = 'subscriptions' | 'material_purchases' | 'custom_classes'
export type FilterColumn = 'id' | 'payment_reference' | 'paypal_order_id'

// Espera de resolución de una compra, agnóstica de proveedor de pago (Wompi, PayPal, ...):
// escucha Realtime sobre la fila de la compra y hace polling de respaldo, hasta que el
// webhook del proveedor correspondiente resuelva el status final. Extraído de
// useWompiCharge.ts porque esta lógica no depende de Wompi en absoluto, solo de la tabla y
// la columna de filtro — usePaypalCharge la reutiliza igual.
export function usePurchaseResolution(table: PurchaseTable, successStatus: 'active' | 'completed' | 'paid') {
  const status = ref<ResolutionStatus>('processing')
  let channel: RealtimeChannel | null = null
  let pollTimer: ReturnType<typeof setTimeout> | null = null

  function stopWatching() {
    if (channel && supabase) {
      supabase.removeChannel(channel)
      channel = null
    }
  }

  function stopPolling() {
    if (pollTimer !== null) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  function stopAll() {
    stopWatching()
    stopPolling()
  }

  function resolveStatus(newStatus: string) {
    status.value = newStatus === successStatus ? 'approved' : 'declined'
    stopAll()
  }

  // Para cursos pagados con Wompi escuchamos por el id de la suscripción, no por
  // payment_reference: en el camino a cuotas propias esa columna queda en null a propósito
  // (la referencia real vive en la fila de la cuota), así que filtrar por ella nunca
  // dispararía el cambio. PayPal no tiene cuotas propias, así que filtra por payment_reference
  // (materiales) o por paypal_order_id (cursos, ya que ahí sí conocemos el id de la orden
  // pero no el id de la fila desde el frontend).
  function watchRow(filterColumn: FilterColumn, filterValue: string) {
    if (!supabase) return
    stopWatching()
    channel = supabase
      .channel(`purchase-${table}-${filterValue}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table, filter: `${filterColumn}=eq.${filterValue}` },
        (payload) => {
          const newStatus = (payload.new as { status: string }).status
          if (newStatus === 'pending') return
          resolveStatus(newStatus)
        },
      )
      .subscribe()
  }

  // Respaldo del Realtime: el webhook del proveedor puede confirmar el pago (y actualizar la
  // fila) antes de que la suscripción de Realtime del navegador termine de activarse — si eso
  // pasa, el evento se pierde para siempre y nunca sabríamos que ya terminó. Este polling
  // consulta la fila directamente cada 2s como red de seguridad, sin importar si Realtime lo
  // detectó primero.
  function pollPurchaseStatus(filterColumn: FilterColumn, filterValue: string, attemptsLeft = 45) {
    pollTimer = setTimeout(async () => {
      if (status.value !== 'processing' || attemptsLeft <= 0 || !supabase) return
      try {
        const { data } = await supabase.from(table).select('status').eq(filterColumn, filterValue).maybeSingle()
        if (data && data.status !== 'pending') {
          resolveStatus(data.status)
          return
        }
      } catch { /* seguimos intentando; el resultado real siempre llega por el webhook */ }
      pollPurchaseStatus(filterColumn, filterValue, attemptsLeft - 1)
    }, 2000)
  }

  function startWaiting(filterColumn: FilterColumn, filterValue: string) {
    status.value = 'processing'
    watchRow(filterColumn, filterValue)
    pollPurchaseStatus(filterColumn, filterValue)
  }

  function reset() {
    stopAll()
    status.value = 'processing'
  }

  return { status, startWaiting, stopAll, reset }
}
