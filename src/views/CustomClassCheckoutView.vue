<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { IconArrowLeft, IconLock, IconCheck, IconCalendarEvent } from '@tabler/icons-vue'
import { supabase } from '@/lib/supabase'
import { useWompiCharge, type CardFields } from '@/composables/useWompiCharge'
import { usePaypalCharge } from '@/composables/usePaypalCharge'
import WompiCardForm from '@/components/ui/WompiCardForm.vue'
import PaypalButtonForm from '@/components/ui/PaypalButtonForm.vue'
import type { Database } from '@/types/database'

type CustomClass = Database['public']['Tables']['custom_classes']['Row']
type CustomClassSchedule = Database['public']['Tables']['custom_class_schedules']['Row']

const route  = useRoute()
const router = useRouter()

const customClass = ref<CustomClass | null>(null)
const schedules    = ref<CustomClassSchedule[]>([])
const loading      = ref(true)

const sortedSchedules = computed(() => [...schedules.value].sort((a, b) => a.class_date.localeCompare(b.class_date)))

const { status, error, threeDs, acceptance, fetchAcceptanceTokens, charge, reset } = useWompiCharge('custom_class')
const {
  status: paypalStatus, error: paypalError, createOrder: paypalCreateOrder,
  onApprove: paypalOnApprove, reset: resetPaypal,
} = usePaypalCharge('custom_class')

const selectedProvider = ref<'wompi' | 'paypal'>('wompi')

// El resumen muestra el precio en la moneda de la pasarela elegida — igual que en el
// checkout de cursos/materiales.
const displayedPrice = computed(() => {
  if (!customClass.value) return ''
  if (selectedProvider.value === 'paypal' && customClass.value.price_usd != null) {
    return `$${customClass.value.price_usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
  }
  return `$${customClass.value.price.toLocaleString('es-CO')}`
})

function fmtScheduleLine(s: CustomClassSchedule) {
  const [y, m, d] = s.class_date.split('-').map(Number)
  const date = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = (t: string) => {
    const [h, min] = t.split(':').map(Number)
    return new Date(2000, 0, 1, h, min).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
  }
  return `${date} · ${time(s.start_time)} – ${time(s.end_time)}`
}

async function loadCustomClass(id: string) {
  if (!supabase) { loading.value = false; return }
  loading.value = true
  // RLS restringe esto al propio estudiante asignado (o a un admin) — un id ajeno
  // simplemente no devuelve fila, nunca la clase de otra persona.
  const [{ data }, { data: scheduleData }] = await Promise.all([
    supabase.from('custom_classes').select('*').eq('id', id).maybeSingle(),
    supabase.from('custom_class_schedules').select('*').eq('custom_class_id', id).order('class_date'),
  ])
  customClass.value = data
  schedules.value   = scheduleData ?? []
  loading.value = false
}

watch(() => route.params.id, (id) => { if (id) loadCustomClass(id as string) }, { immediate: true })

onMounted(() => fetchAcceptanceTokens())

// Igual que en el checkout de cursos: un pequeño respiro para que el estudiante vea el
// "Pago aprobado" antes de llevarlo a su aula, donde queda la clase personalizada visible
// (pestaña "Mis clases") en vez de dejarlo varado en esta misma pantalla de checkout.
function goToAula() {
  setTimeout(() => router.push('/aula?tab=custom-classes'), 1800)
}
watch(status, (value) => { if (value === 'approved') goToAula() })
watch(paypalStatus, (value) => { if (value === 'approved') goToAula() })

function onSubmit(card: CardFields) {
  if (customClass.value) charge(customClass.value.id, card)
}

function onPaypalCreateOrder(_installmentPlan: number, resolve: (orderId: string) => void, reject: (err: unknown) => void) {
  if (!customClass.value) { reject(new Error('Clase no encontrada')); return }
  paypalCreateOrder(customClass.value.id).then(resolve, reject)
}
</script>

<template>
  <div class="min-h-screen bg-brand-cream py-12 px-6">
    <div class="max-w-md mx-auto">
      <RouterLink to="/aula" class="inline-flex items-center gap-1.5 text-sm text-gray-400
                                    hover:text-brand-wine transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver
      </RouterLink>

      <div v-if="loading" class="card p-8 text-center text-sm text-gray-400">Cargando...</div>

      <div v-else-if="!customClass" class="text-center text-gray-400 py-20">
        Clase no encontrada.
      </div>

      <div v-else-if="customClass.status === 'cancelled'" class="card p-8 text-center">
        <p class="text-sm text-gray-500">Esta clase fue cancelada.</p>
      </div>

      <!-- Ya pagada: mostrar directamente los datos para unirse. -->
      <div v-else-if="customClass.status === 'paid'" class="card p-8">
        <div class="flex items-center justify-center gap-2 text-sm font-medium text-emerald-600 mb-4">
          <IconCheck :size="16" /> Esta clase ya está pagada
        </div>
        <div class="bg-brand-cream rounded-xl p-4">
          <div class="text-sm font-medium text-gray-800">{{ customClass.title }}</div>
          <div v-for="s in sortedSchedules" :key="s.id" class="flex items-center gap-1.5 text-xs text-gray-400 mt-1">
            <IconCalendarEvent :size="12" /> {{ fmtScheduleLine(s) }}
          </div>
        </div>
        <a v-if="customClass.meet_link" :href="customClass.meet_link" target="_blank"
           class="inline-flex items-center justify-center gap-2 bg-brand-wine text-white font-semibold
                  px-6 py-3 rounded-full hover:bg-brand-coffee active:scale-95 transition-all duration-200
                  w-full mt-5">
          Unirme a la clase
        </a>
      </div>

      <div v-else class="card p-8">
        <div class="flex items-center gap-1.5 text-xs font-medium tracking-[2px] uppercase
                    text-brand-coffee mb-5">
          <IconLock :size="13" /> Pago seguro
        </div>
        <h1 class="font-display font-light text-2xl text-gray-900 mb-1">Confirmar clase</h1>
        <p class="text-sm text-gray-400 mb-7">Tu clase personalizada quedará confirmada al completar el pago.</p>

        <div class="bg-brand-cream rounded-xl p-4 mb-7">
          <div class="flex justify-between items-center">
            <div>
              <div class="text-sm font-medium text-gray-800">{{ customClass.title }}</div>
              <div v-for="s in sortedSchedules" :key="s.id" class="flex items-center gap-1.5 text-xs text-gray-400 mt-0.5">
                <IconCalendarEvent :size="12" /> {{ fmtScheduleLine(s) }}
              </div>
            </div>
            <div class="font-display text-2xl font-light text-gray-900">{{ displayedPrice }}</div>
          </div>
          <p v-if="customClass.description" class="text-xs text-gray-500 leading-relaxed font-light mt-3 pt-3 border-t border-gray-100">
            {{ customClass.description }}
          </p>
        </div>

        <p v-if="customClass.price_usd != null" class="text-xs font-medium text-gray-500 mb-2">Elige cómo pagar</p>
        <div v-if="customClass.price_usd != null" class="grid grid-cols-2 gap-3 mb-5">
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
          :amount="customClass.price"
          :currency="customClass.currency"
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
          :amount-usd="customClass.price_usd!"
          :status="paypalStatus"
          :error="paypalError"
          accent="warm"
          @create-order="onPaypalCreateOrder"
          @approve="paypalOnApprove"
          @retry="resetPaypal"
        />

        <a v-if="(status === 'approved' || paypalStatus === 'approved') && customClass.meet_link"
           :href="customClass.meet_link" target="_blank"
           class="inline-flex items-center justify-center gap-2 bg-brand-wine text-white font-semibold
                  px-6 py-3 rounded-full hover:bg-brand-coffee active:scale-95 transition-all duration-200
                  w-full mt-4">
          Unirme a la clase
        </a>

        <p class="text-center text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
          <IconLock :size="12" />
          Pago procesado de forma segura por {{ selectedProvider === 'wompi' ? 'Wompi' : 'PayPal' }}
        </p>
      </div>
    </div>
  </div>
</template>
