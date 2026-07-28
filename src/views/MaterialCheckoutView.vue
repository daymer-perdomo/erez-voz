<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { IconArrowLeft, IconLock } from '@tabler/icons-vue'
import { useMaterialsStore } from '@/stores/materials'
import { useWompiCharge, type CardFields } from '@/composables/useWompiCharge'
import { usePaypalCharge } from '@/composables/usePaypalCharge'
import WompiCardForm from '@/components/ui/WompiCardForm.vue'
import PaypalButtonForm from '@/components/ui/PaypalButtonForm.vue'

const route  = useRoute()
const router = useRouter()
const store  = useMaterialsStore()

const material = computed(() => store.getMaterial(route.params.id as string))

const { status, error, threeDs, acceptance, fetchAcceptanceTokens, charge, reset } = useWompiCharge('material')
const {
  status: paypalStatus, error: paypalError, createOrder: paypalCreateOrder,
  onApprove: paypalOnApprove, reset: resetPaypal,
} = usePaypalCharge('material')

const selectedProvider = ref<'wompi' | 'paypal'>('wompi')

// El resumen del material muestra el precio en la moneda de la pasarela elegida — cambia
// junto con el selector, en vez de quedarse siempre en COP aunque se pague con PayPal.
const displayedPrice = computed(() => {
  if (!material.value) return ''
  if (selectedProvider.value === 'paypal' && material.value.price_usd != null) {
    return `$${material.value.price_usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
  }
  return `$${material.value.price.toLocaleString('es-CO')}`
})

onMounted(async () => {
  if (store.materials.length === 0) await store.fetchMaterials()
  fetchAcceptanceTokens()
})

function goToMaterial() {
  if (!material.value) return
  const materialId = material.value.id
  setTimeout(() => router.push(`/tienda/${materialId}`), 1800)
}

watch(status, (value) => { if (value === 'approved') goToMaterial() })
watch(paypalStatus, (value) => { if (value === 'approved') goToMaterial() })

function onSubmit(card: CardFields) {
  if (material.value) charge(material.value.id, card)
}

function onPaypalCreateOrder(_installmentPlan: number, resolve: (orderId: string) => void, reject: (err: unknown) => void) {
  if (!material.value) { reject(new Error('Material no encontrado')); return }
  paypalCreateOrder(material.value.id).then(resolve, reject)
}
</script>

<template>
  <div class="min-h-screen bg-brand-cream py-12 px-6">
    <div class="max-w-md mx-auto">
      <RouterLink :to="material ? `/tienda/${material.id}` : '/tienda'"
                  class="inline-flex items-center gap-1.5 text-sm text-gray-400
                         hover:text-brand-wine transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver
      </RouterLink>

      <div v-if="material" class="card p-8">
        <div class="flex items-center gap-1.5 text-xs font-medium tracking-[2px] uppercase
                    text-brand-coffee mb-5">
          <IconLock :size="13" /> Pago seguro
        </div>
        <h1 class="font-display font-light text-2xl text-gray-900 mb-1">Confirmar compra</h1>
        <p class="text-sm text-gray-400 mb-7">Descarga inmediata del material completo al completar el pago.</p>

        <div class="bg-brand-cream rounded-xl p-4 mb-7">
          <div class="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
            <div class="min-w-0">
              <div class="text-sm font-medium text-gray-800 break-words">{{ material.title }}</div>
              <div class="text-xs text-gray-400 mt-0.5">
                Compra única · descarga permanente
                <template v-if="material.page_count"> · {{ material.page_count }} páginas</template>
              </div>
            </div>
            <div class="font-display text-2xl font-light text-gray-900 sm:flex-shrink-0">
              {{ displayedPrice }}
            </div>
          </div>
          <p v-if="material.description" class="text-xs text-gray-500 leading-relaxed font-light mt-3 pt-3 border-t border-gray-100">
            {{ material.description }}
          </p>
        </div>

        <p v-if="material.price_usd != null" class="text-xs font-medium text-gray-500 mb-2">Elige cómo pagar</p>
        <div v-if="material.price_usd != null" class="grid grid-cols-2 gap-3 mb-5">
          <button type="button"
                  class="flex items-center justify-center py-4 rounded-xl border-2 transition-all duration-150"
                  :class="selectedProvider === 'wompi'
                    ? 'bg-white border-brand-wine shadow-md shadow-brand-wine/10'
                    : 'bg-brand-cream border-transparent opacity-50 grayscale hover:opacity-80 hover:bg-white'"
                  @click="selectedProvider = 'wompi'">
            <img src="/assets/pasarelas/wompi.webp" alt="Pagar con Wompi" class="h-10 w-auto object-contain" />
          </button>
          <button type="button"
                  class="flex items-center justify-center py-4 rounded-xl border-2 transition-all duration-150"
                  :class="selectedProvider === 'paypal'
                    ? 'bg-white border-brand-wine shadow-md shadow-brand-wine/10'
                    : 'bg-brand-cream border-transparent opacity-50 grayscale hover:opacity-80 hover:bg-white'"
                  @click="selectedProvider = 'paypal'">
            <img src="/assets/pasarelas/paypal.webp" alt="Pagar con PayPal" class="h-10 w-auto object-contain" />
          </button>
        </div>

        <div class="flex items-baseline justify-between mb-5 pb-4 border-b border-gray-100">
          <span class="text-xs text-gray-400">Total a pagar</span>
          <span class="font-display text-3xl font-light text-gray-900">{{ displayedPrice }}</span>
        </div>

        <WompiCardForm
          v-if="selectedProvider === 'wompi'"
          :amount="material.price"
          :currency="material.currency"
          :status="status"
          :error="error"
          :acceptance="acceptance"
          :three-ds="threeDs"
          accent="warm"
          @submit="onSubmit"
          @retry="reset"
        />
        <PaypalButtonForm
          v-else
          :amount-usd="material.price_usd!"
          :status="paypalStatus"
          :error="paypalError"
          accent="warm"
          @create-order="onPaypalCreateOrder"
          @approve="paypalOnApprove"
          @retry="resetPaypal"
        />

        <p class="text-center text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
          <IconLock :size="12" />
          Pago procesado de forma segura por {{ selectedProvider === 'wompi' ? 'Wompi' : 'PayPal' }}
        </p>
      </div>

      <div v-else class="text-center text-gray-400 py-20">Material no encontrado.</div>
    </div>
  </div>
</template>
