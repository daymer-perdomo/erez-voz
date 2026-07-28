<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { IconArrowLeft, IconLock, IconCalendarOff } from '@tabler/icons-vue'
import { useCoursesStore } from '@/stores/courses'
import { useWompiCharge, type CardFields } from '@/composables/useWompiCharge'
import { usePaypalCharge } from '@/composables/usePaypalCharge'
import WompiCardForm from '@/components/ui/WompiCardForm.vue'
import PaypalButtonForm from '@/components/ui/PaypalButtonForm.vue'
import { supabase } from '@/lib/supabase'
import ScheduleCalendar from '@/components/ui/ScheduleCalendar.vue'
import type { Database } from '@/types/database'

type Schedule = Database['public']['Tables']['course_schedules']['Row']

const route  = useRoute()
const router = useRouter()
const store  = useCoursesStore()

const course = computed(() => store.getCourse(route.params.id as string))
const { status, error, threeDs, acceptance, fetchAcceptanceTokens, charge, reset } = useWompiCharge('course')
const {
  status: paypalStatus, error: paypalError, createOrder: paypalCreateOrder,
  onApprove: paypalOnApprove, reset: resetPaypal,
} = usePaypalCharge('course')

const selectedProvider = ref<'wompi' | 'paypal'>('wompi')

// El resumen del curso muestra el precio en la moneda de la pasarela elegida — cambia junto
// con el selector, en vez de quedarse siempre en COP aunque el usuario esté pagando con PayPal.
const displayedPrice = computed(() => {
  if (!course.value) return ''
  if (selectedProvider.value === 'paypal' && course.value.price_usd != null) {
    return `$${course.value.price_usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
  }
  return `$${course.value.price.toLocaleString('es-CO')}`
})

// "Suscripción mensual" no es coherente para un curso con fecha de finalización fija
// (no se renueva indefinidamente cada mes) — si el admin definió esa fecha, se muestra
// en su lugar hasta cuándo tiene acceso el estudiante.
const courseDurationLabel = computed(() => {
  if (course.value?.end_date) {
    const [y, m, d] = course.value.end_date.split('-').map(Number)
    const formatted = new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
    return `Acceso hasta el ${formatted}`
  }
  return 'Suscripción mensual'
})

const levelLabel: Record<string, string> = {
  beginner: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado',
}

const schedules         = ref<Schedule[]>([])
const schedulesLoading  = ref(true)
const hasSchedule       = computed(() => schedules.value.length > 0)
const scheduleConfirmed = ref(false)
const canPay            = computed(() => hasSchedule.value && scheduleConfirmed.value)

async function loadSchedules(courseId: string) {
  if (!supabase) { schedulesLoading.value = false; return }
  schedulesLoading.value  = true
  scheduleConfirmed.value = false
  const { data } = await supabase.from('course_schedules').select('*').eq('course_id', courseId)
  schedules.value        = data ?? []
  schedulesLoading.value = false
}

watch(() => route.params.id, (id) => { if (id) loadSchedules(id as string) }, { immediate: true })

// Support landing here directly (bookmarked/shared link, page refresh),
// not only via navigation from a page that already populated the store.
onMounted(() => {
  if (store.courses.length === 0) store.fetchCourses()
  fetchAcceptanceTokens()
})

function goToAula() {
  const returnTo = route.query.returnTo as string | undefined
  setTimeout(() => router.push(returnTo ?? '/aula'), 1800)
}

watch(status, (value) => { if (value === 'approved') goToAula() })
watch(paypalStatus, (value) => { if (value === 'approved') goToAula() })

function onSubmit(card: CardFields) {
  if (course.value && canPay.value) charge(course.value.id, card)
}

function onPaypalCreateOrder(installmentPlan: number, resolve: (orderId: string) => void, reject: (err: unknown) => void) {
  if (!course.value || !canPay.value) { reject(new Error('Confirma el calendario antes de pagar')); return }
  paypalCreateOrder(course.value.id, installmentPlan).then(resolve, reject)
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-12 px-6">
    <div :class="course && !schedulesLoading && hasSchedule ? 'max-w-5xl' : 'max-w-md'" class="mx-auto">
      <RouterLink to="/cursos" class="inline-flex items-center gap-1.5 text-sm text-gray-400
                                      hover:text-brand-teal transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver
      </RouterLink>

      <div v-if="!course" class="text-center text-gray-400 py-20">Curso no encontrado.</div>

      <!-- Cargando horario -->
      <div v-else-if="schedulesLoading" class="card p-8 text-center text-sm text-gray-400">Cargando...</div>

      <!-- Sin horario configurado: no se permite pagar -->
      <div v-else-if="!hasSchedule" class="card p-8">
        <div class="flex items-center gap-1.5 text-xs font-medium tracking-[2px] uppercase
                    text-brand-mint mb-5">
          <IconLock :size="13" /> Pago seguro
        </div>
        <h1 class="font-display font-light text-2xl text-gray-900 mb-1">Confirmar suscripción</h1>
        <p class="text-sm text-gray-400 mb-7">Acceso inmediato al curso al completar el pago.</p>

        <div class="bg-gray-50 rounded-xl p-4 mb-7">
          <div class="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
            <div class="min-w-0">
              <span class="text-[10px] font-semibold uppercase tracking-wider text-brand-teal
                          bg-emerald-50 px-2 py-0.5 rounded-full">
                {{ levelLabel[course.level] ?? course.level }}
              </span>
              <div class="text-sm font-medium text-gray-800 mt-1.5 break-words">{{ course.title }}</div>
              <div class="text-xs text-gray-400 mt-0.5">{{ courseDurationLabel }}</div>
            </div>
            <div class="font-display text-2xl font-light text-gray-900 sm:flex-shrink-0">${{ course.price.toLocaleString('es-CO') }}</div>
          </div>
          <p v-if="course.description" class="text-xs text-gray-500 leading-relaxed font-light mt-3 pt-3 border-t border-gray-100">
            {{ course.description }}
          </p>
        </div>

        <div class="border border-dashed border-amber-300 rounded-xl p-5
                    bg-amber-50/50 text-center flex flex-col items-center gap-2">
          <IconCalendarOff :size="22" class="text-amber-500" />
          <p class="text-sm font-medium text-amber-700">Este curso todavía no tiene horario de clases asignado.</p>
          <p class="text-xs text-amber-600/80">No puedes completar la compra hasta que definamos los días y horas de las clases. Vuelve pronto.</p>
          <RouterLink to="/cursos" class="text-xs font-medium text-brand-teal hover:underline mt-1">
            Ver otros cursos
          </RouterLink>
        </div>
      </div>

      <!-- Horario disponible: resumen + calendario a la izquierda, confirmación y pago a la derecha -->
      <div v-else class="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div class="card p-8">
          <div class="flex items-center gap-1.5 text-xs font-medium tracking-[2px] uppercase
                      text-brand-mint mb-5">
            <IconLock :size="13" /> Pago seguro
          </div>
          <h1 class="font-display font-light text-2xl text-gray-900 mb-1">Confirmar suscripción</h1>
          <p class="text-sm text-gray-400 mb-7">
            Revisa el calendario de clases y confirma que estás de acuerdo antes de pagar.
          </p>

          <div class="bg-gray-50 rounded-xl p-4 mb-7">
            <div class="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
              <div class="min-w-0">
                <span class="text-[10px] font-semibold uppercase tracking-wider text-brand-teal
                            bg-emerald-50 px-2 py-0.5 rounded-full">
                  {{ levelLabel[course.level] ?? course.level }}
                </span>
                <div class="text-sm font-medium text-gray-800 mt-1.5 break-words">{{ course.title }}</div>
                <div class="text-xs text-gray-400 mt-0.5">{{ courseDurationLabel }}</div>
              </div>
              <div class="font-display text-2xl font-light text-gray-900 sm:flex-shrink-0">{{ displayedPrice }}</div>
            </div>
            <p v-if="course.description" class="text-xs text-gray-500 leading-relaxed font-light mt-3 pt-3 border-t border-gray-100">
              {{ course.description }}
            </p>
          </div>

          <ScheduleCalendar :schedules="schedules" :end-date="course.end_date" />
        </div>

        <div class="card p-6 flex flex-col gap-2 lg:sticky lg:top-6">
          <label class="flex items-start gap-2.5 rounded-xl border p-3.5 cursor-pointer transition-colors"
                 :class="scheduleConfirmed ? 'border-brand-mint/40 bg-emerald-50' : 'border-gray-200 hover:border-brand-mint/30'">
            <input v-model="scheduleConfirmed" type="checkbox"
                   class="mt-0.5 w-4 h-4 accent-brand-teal flex-shrink-0" />
            <span class="text-xs leading-relaxed" :class="scheduleConfirmed ? 'text-brand-teal font-medium' : 'text-gray-600'">
              Revisé el calendario de clases y estoy de acuerdo con los días y horarios programados.
            </span>
          </label>

          <div class="mt-4" :class="!canPay ? 'opacity-40 pointer-events-none select-none' : ''">
            <p v-if="course.price_usd != null" class="text-xs font-medium text-gray-500 mb-2">Elige cómo pagar</p>
            <div v-if="course.price_usd != null" class="grid grid-cols-2 gap-3 mb-5">
              <button type="button"
                      class="flex items-center justify-center py-4 rounded-xl border-2 transition-all duration-150"
                      :class="selectedProvider === 'wompi'
                        ? 'bg-white border-brand-mint shadow-md shadow-brand-mint/10'
                        : 'bg-gray-50 border-transparent opacity-50 grayscale hover:opacity-80 hover:bg-white'"
                      @click="selectedProvider = 'wompi'">
                <img src="/assets/pasarelas/wompi.webp" alt="Pagar con Wompi" class="h-10 w-auto object-contain" />
              </button>
              <button type="button"
                      class="flex items-center justify-center py-4 rounded-xl border-2 transition-all duration-150"
                      :class="selectedProvider === 'paypal'
                        ? 'bg-white border-brand-mint shadow-md shadow-brand-mint/10'
                        : 'bg-gray-50 border-transparent opacity-50 grayscale hover:opacity-80 hover:bg-white'"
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
              :amount="course.price"
              :currency="course.currency"
              :status="status"
              :error="error"
              :acceptance="acceptance"
              :three-ds="threeDs"
              :allow-installment-plan="true"
              @submit="onSubmit"
              @retry="reset"
            />
            <PaypalButtonForm
              v-else
              :amount-usd="course.price_usd!"
              :status="paypalStatus"
              :error="paypalError"
              :allow-installment-plan="true"
              @create-order="onPaypalCreateOrder"
              @approve="paypalOnApprove"
              @retry="resetPaypal"
            />

            <p class="text-center text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
              <IconLock :size="12" />
              Pago procesado de forma segura por {{ selectedProvider === 'wompi' ? 'Wompi' : 'PayPal' }}
            </p>
          </div>
          <p v-if="!canPay" class="text-center text-xs text-amber-600">
            Marca la casilla anterior para habilitar el pago.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
