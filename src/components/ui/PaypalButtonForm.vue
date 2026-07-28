<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch, computed } from 'vue'
import { IconLock, IconCheck, IconX, IconLoader2 } from '@tabler/icons-vue'
import type { PaypalChargeStatus } from '@/composables/usePaypalCharge'
import BaseSelect from './BaseSelect.vue'

const props = withDefaults(defineProps<{
  amountUsd: number
  status: PaypalChargeStatus
  error: string | null
  // Cuotas propias de EresVoz (cobro automático recurrente vía PayPal Vault) — solo
  // aplican a cursos, igual que en WompiCardForm.
  allowInstallmentPlan?: boolean
  // 'warm' para checkouts de Tienda/Clase Personalizada, 'cool' (default) para Cursos.
  accent?: 'cool' | 'warm'
}>(), {
  allowInstallmentPlan: false,
  accent: 'cool',
})

const retryBtnClass = computed(() => props.accent === 'warm'
  ? 'w-full justify-center inline-flex items-center gap-2 bg-brand-wine text-white font-medium text-sm px-5 py-2.5 rounded-full hover:bg-brand-coffee transition-all duration-200 active:scale-95'
  : 'btn-primary px-5 py-2.5 text-sm font-medium w-full justify-center')

const emit = defineEmits<{
  createOrder: [installmentPlan: number, resolve: (orderId: string) => void, reject: (err: unknown) => void]
  approve: [orderId: string]
  retry: []
}>()

const planOptions = [1, 3, 6]
const installmentPlan = ref(1)
// Los Smart Buttons de PayPal viven en un iframe, que se pinta en su propia capa de
// composición por encima de cualquier z-index nuestro — mientras la lista del select está
// abierta, hay que ocultar visualmente el contenedor (sin desmontarlo, ver v-show abajo) para
// que no tape las opciones.
const planSelectOpen = ref(false)

function planLabel(n: number) {
  if (n === 1) return 'Pago único'
  const perInstallment = (props.amountUsd / n).toFixed(2)
  return `${n} cuotas mensuales de $${perInstallment} USD`
}

const planSelectOptions = computed(() => planOptions.map(n => ({ value: n, label: planLabel(n) })))

const buttonContainer = ref<HTMLDivElement | null>(null)
let paypalButtons: { render: (el: HTMLElement) => void; close?: () => void } | null = null

function loadSdk(): Promise<void> {
  if (window.paypal) return Promise.resolve()
  const clientId = import.meta.env.VITE_PAYPAL_CLIENT_ID as string | undefined
  if (!clientId) return Promise.reject(new Error('Falta configurar VITE_PAYPAL_CLIENT_ID.'))

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-paypal-sdk]')
    if (existing) { existing.addEventListener('load', () => resolve()); return }
    const script = document.createElement('script')
    script.src = `https://www.paypal.com/sdk/js?client-id=${clientId}&currency=USD&intent=capture`
    script.dataset.paypalSdk = 'true'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('No se pudo cargar el SDK de PayPal.'))
    document.head.appendChild(script)
  })
}

async function renderButtons() {
  if (!buttonContainer.value) return
  await loadSdk()
  if (!window.paypal || !buttonContainer.value) return

  // Al reintentar (retry tras un rechazo) esta función se vuelve a llamar sobre el mismo
  // contenedor, que ya no se destruye entre estados (ver template) — hay que limpiar la
  // instancia anterior o quedarían dos sets de botones apilados.
  paypalButtons?.close?.()
  buttonContainer.value.innerHTML = ''

  paypalButtons = window.paypal.Buttons({
    style: { layout: 'vertical', shape: 'rect', label: 'pay' },
    // Lee el plan seleccionado en el momento del click, no el que había cuando se montó el
    // botón — el selector vive fuera del control del SDK, así que hay que consultarlo aquí.
    createOrder: () => new Promise<string>((resolve, reject) => emit('createOrder', installmentPlan.value, resolve, reject)),
    onApprove: async (data: { orderID: string }) => { emit('approve', data.orderID) },
    // Si el usuario cierra el popup manualmente, nada más lo detecta — sin esto el composable
    // queda congelado en 'creating_order'/'capturing' para siempre. Resetear a 'idle' vuelve
    // a montar un botón fresco y desbloquea al usuario para reintentar.
    onCancel: () => emit('retry'),
    // onError SOLO debe cubrir fallas del SDK que nuestro propio createOrder/onApprove nunca
    // pudieron capturar (ambos ya ponen status='error' con un mensaje útil antes de fallar) —
    // si aquí también emitiéramos 'retry', resetearíamos a 'idle' de inmediato y el mensaje
    // de error nunca llegaría a verse. Solo lo dejamos como diagnóstico en consola.
    onError: (err: unknown) => { console.error('PayPal SDK error', err) },
  })
  paypalButtons.render(buttonContainer.value)
}

onMounted(() => {
  if (props.status === 'idle') renderButtons()
})

// Los Smart Buttons no se re-renderizan solos tras un rechazo — al reintentar, hay que
// volver a montarlos en el mismo contenedor.
watch(() => props.status, (value) => {
  if (value === 'idle') renderButtons()
})

onUnmounted(() => {
  paypalButtons?.close?.()
})
</script>

<template>
  <div>
    <!-- v-show, NUNCA v-if: mientras el popup de PayPal está abierto, este contenedor debe
         seguir existiendo en el DOM. Si Vue lo destruye (como hacía v-if en cuanto status
         pasaba a 'creating_order', justo al hacer click), el componente de PayPal que vive
         adentro se destruye con él y el popup se cierra solo — sin ningún error visible. -->
    <div v-show="status === 'idle' || status === 'error'" class="flex flex-col gap-3">
      <div v-if="allowInstallmentPlan && status === 'idle'">
        <label class="text-xs font-medium text-gray-600 mb-1 block">Plan de pago</label>
        <BaseSelect v-model="installmentPlan" :options="planSelectOptions" :accent="accent" @update:open="planSelectOpen = $event" />
        <p v-if="installmentPlan > 1" class="text-[11px] text-gray-400 mt-1">
          PayPal guardará tu método de pago para cobrar automáticamente cada cuota mensual.
        </p>
      </div>

      <div v-show="status === 'idle'" ref="buttonContainer" id="paypal-button-container"
           :class="planSelectOpen ? 'opacity-0 pointer-events-none' : ''" />
      <template v-if="status === 'error'">
        <p v-if="error" class="text-center text-xs text-red-500">{{ error }}</p>
        <button :class="retryBtnClass" @click="emit('retry')">
          <IconLock :size="13" /> Reintentar pago
        </button>
      </template>
      <p v-if="status === 'idle'" class="text-center text-xs text-gray-400">
        Pagarás <strong>${{ (amountUsd / installmentPlan).toFixed(2) }} USD</strong>
        {{ installmentPlan > 1 ? '(cuota 1)' : '' }} con tu cuenta de PayPal o tarjeta internacional.
      </p>
    </div>

    <div v-if="status === 'creating_order'" class="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
      <IconLoader2 :size="16" class="animate-spin" /> Preparando tu orden de PayPal...
    </div>

    <div v-if="status === 'capturing' || status === 'processing'" class="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
      <IconLoader2 :size="16" class="animate-spin" /> Confirmando el pago con PayPal...
    </div>

    <div v-if="status === 'approved'" class="flex items-center justify-center gap-2 text-sm font-medium text-emerald-600 py-6">
      <IconCheck :size="16" /> Pago aprobado
    </div>

    <div v-if="status === 'declined'" class="flex flex-col items-center gap-3 py-4">
      <div class="flex items-center gap-2 text-sm font-medium text-red-500">
        <IconX :size="16" /> El pago no fue aprobado.
      </div>
      <button class="btn-primary px-5 py-2.5 text-sm font-medium w-full justify-center" @click="emit('retry')">
        <IconLock :size="13" /> Intentar de nuevo
      </button>
    </div>
  </div>
</template>
