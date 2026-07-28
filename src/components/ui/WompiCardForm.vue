<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { IconLock, IconCheck, IconX, IconLoader2, IconShieldCheck } from '@tabler/icons-vue'
import type { AcceptanceTokens, CardFields, ThreeDsChallenge, WompiChargeStatus } from '@/composables/useWompiCharge'
import BaseSelect from './BaseSelect.vue'

const props = withDefaults(defineProps<{
  amount: number
  currency: string
  status: WompiChargeStatus
  error: string | null
  acceptance: AcceptanceTokens | null
  threeDs: ThreeDsChallenge | null
  // Cuotas propias de EresVoz (cobro automático recurrente) — solo aplican a cursos.
  allowInstallmentPlan?: boolean
  // 'warm' para checkouts de Tienda/Clase Personalizada, 'cool' (default) para Cursos.
  accent?: 'cool' | 'warm'
}>(), {
  allowInstallmentPlan: false,
  accent: 'cool',
})

const emit = defineEmits<{
  submit: [payload: CardFields]
  retry: []
}>()

const currentYear = new Date().getFullYear()
const years = Array.from({ length: 15 }, (_, i) => String(currentYear + i))
const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const planOptions = [1, 3, 6]

const form = reactive({
  number: '',
  cardHolder: '',
  expMonth: months[0],
  expYear: years[0],
  cvc: '',
  email: '',
  installmentPlan: 1,
})

function planLabel(n: number) {
  if (n === 1) return 'Pago único'
  const perInstallment = Math.round(props.amount / n)
  return `${n} cuotas mensuales de $${perInstallment.toLocaleString('es-CO')}`
}

const monthOptions = months.map(m => ({ value: m, label: m }))
const yearOptions = years.map(y => ({ value: y, label: y }))
const planSelectOptions = computed(() => planOptions.map(n => ({ value: n, label: planLabel(n) })))

const acceptTerms = ref(false)
const acceptPersonalData = ref(false)

// Longitud real del PAN según el prefijo (BIN) — sin esto, el campo dejaba seguir escribiendo
// hasta 19 dígitos sin importar la marca detectada (ej. una Visa que empieza en 4 son 16, no 19).
function cardDigitLength(digits: string): number {
  if (/^3[47]/.test(digits)) return 15 // Amex
  if (/^3(?:0[0-5]|[68])/.test(digits)) return 14 // Diners Club
  return 16 // Visa, Mastercard, Discover, JCB y el resto — el caso común
}

function formatCardNumber(digits: string): string {
  return digits.replace(/(.{4})/g, '$1 ').trim()
}

const cardNumberDisplay = ref('')

// No usamos v-model con un computed get/set acá a propósito: cuando el recorte a
// cardDigitLength() deja el string resultante IGUAL al que ya había antes de la tecla de más
// (ej. sigues escribiendo después del dígito 16 de una Visa), Vue no siempre fuerza la
// reescritura del `value` nativo del input si el valor ligado "no cambió" — el navegador se
// queda mostrando lo que él mismo insertó de más, aunque `form.number` sí quede bien recortado
// por dentro. Fijar `target.value` a mano en cada tecla evita depender de esa detección de
// cambios y garantiza que lo que se ve siempre sea exactamente lo que se va a enviar.
function onCardNumberInput(e: Event) {
  const target = e.target as HTMLInputElement
  const digits = target.value.replace(/\D/g, '').slice(0, cardDigitLength(target.value.replace(/\D/g, '')))
  form.number = digits
  const formatted = formatCardNumber(digits)
  cardNumberDisplay.value = formatted
  target.value = formatted
}

const isValid = computed(() =>
  form.number.length === cardDigitLength(form.number) &&
  form.cardHolder.trim().length >= 5 &&
  form.cvc.length >= 3 &&
  /^\S+@\S+\.\S+$/.test(form.email) &&
  acceptTerms.value && acceptPersonalData.value &&
  !!props.acceptance,
)

const busy = computed(() =>
  props.status === 'tokenizing' || props.status === 'charging' || props.status === 'processing',
)

function onSubmit() {
  if (!isValid.value || busy.value) return
  emit('submit', { ...form })
}

const focusRing = computed(() => props.accent === 'warm' ? 'focus:border-brand-wine' : 'focus:border-brand-mint')
const linkAccent = computed(() => props.accent === 'warm' ? 'text-brand-coffee' : 'text-brand-teal')
const checkboxAccent = computed(() => props.accent === 'warm' ? 'accent-brand-wine' : 'accent-brand-teal')
const submitBtnClass = computed(() => props.accent === 'warm'
  ? 'w-full justify-center mt-2 disabled:opacity-40 inline-flex items-center gap-2 bg-brand-wine text-white font-medium text-sm px-5 py-2.5 rounded-full hover:bg-brand-coffee transition-all duration-200 active:scale-95'
  : 'btn-primary px-5 py-2.5 text-sm font-medium w-full justify-center mt-2 disabled:opacity-40')
const retryBtnClass = computed(() => props.accent === 'warm'
  ? 'w-full justify-center inline-flex items-center gap-2 bg-brand-wine text-white font-medium text-sm px-5 py-2.5 rounded-full hover:bg-brand-coffee transition-all duration-200 active:scale-95'
  : 'btn-primary px-5 py-2.5 text-sm font-medium w-full justify-center')
</script>

<template>
  <div>
    <form v-if="status === 'idle' || status === 'error'" class="flex flex-col gap-3" @submit.prevent="onSubmit">
      <div>
        <label class="text-xs font-medium text-gray-600 mb-1 block">Número de tarjeta</label>
        <input :value="cardNumberDisplay" @input="onCardNumberInput" type="text" inputmode="numeric" maxlength="23"
               placeholder="4242 4242 4242 4242"
               class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none"
               :class="focusRing" />
      </div>

      <div>
        <label class="text-xs font-medium text-gray-600 mb-1 block">Nombre del titular</label>
        <input v-model="form.cardHolder" type="text" placeholder="Como aparece en la tarjeta"
               class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none"
               :class="focusRing" />
      </div>

      <div class="grid grid-cols-3 gap-2">
        <div>
          <label class="text-xs font-medium text-gray-600 mb-1 block">Mes</label>
          <BaseSelect v-model="form.expMonth" :options="monthOptions" :accent="accent" />
        </div>
        <div>
          <label class="text-xs font-medium text-gray-600 mb-1 block">Año</label>
          <BaseSelect v-model="form.expYear" :options="yearOptions" :accent="accent" />
        </div>
        <div>
          <label class="text-xs font-medium text-gray-600 mb-1 block">CVC</label>
          <input v-model="form.cvc" type="text" inputmode="numeric" maxlength="4" placeholder="123"
                 class="w-full border border-gray-200 rounded-xl px-2 py-2.5 text-sm outline-none"
                 :class="focusRing" />
        </div>
      </div>

      <div>
        <label class="text-xs font-medium text-gray-600 mb-1 block">Correo electrónico</label>
        <input v-model="form.email" type="email" placeholder="tu@correo.com"
               class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none"
               :class="focusRing" />
      </div>

      <div v-if="allowInstallmentPlan">
        <label class="text-xs font-medium text-gray-600 mb-1 block">Plan de pago</label>
        <BaseSelect v-model="form.installmentPlan" :options="planSelectOptions" :accent="accent" />
        <p v-if="form.installmentPlan > 1" class="text-[11px] text-gray-400 mt-1">
          Cobramos automáticamente cada cuota mensual a esta misma tarjeta.
        </p>
      </div>

      <div class="flex flex-col gap-2 mt-1">
        <label class="flex items-start gap-2 text-xs text-gray-600 cursor-pointer">
          <input v-model="acceptTerms" type="checkbox" class="mt-0.5 w-3.5 h-3.5 flex-shrink-0" :class="checkboxAccent" />
          <span>
            Acepto los
            <a v-if="acceptance" :href="acceptance.acceptanceTokenPermalink" target="_blank"
               class="hover:underline" :class="linkAccent">términos y condiciones</a>
            <span v-else>términos y condiciones</span> de Wompi.
          </span>
        </label>
        <label class="flex items-start gap-2 text-xs text-gray-600 cursor-pointer">
          <input v-model="acceptPersonalData" type="checkbox" class="mt-0.5 w-3.5 h-3.5 flex-shrink-0" :class="checkboxAccent" />
          <span>
            Autorizo el
            <a v-if="acceptance" :href="acceptance.personalAuthPermalink" target="_blank"
               class="hover:underline" :class="linkAccent">tratamiento de mis datos personales</a>
            <span v-else>tratamiento de mis datos personales</span>.
          </span>
        </label>
      </div>

      <button type="submit" :disabled="!isValid" :class="submitBtnClass">
        <IconLock :size="13" />
        Pagar ${{ Math.round(amount / form.installmentPlan).toLocaleString('es-CO') }} {{ currency }}
        {{ form.installmentPlan > 1 ? '(cuota 1)' : '' }}
      </button>

      <p v-if="!acceptance" class="text-center text-xs text-gray-400">Cargando información de Wompi...</p>
      <p v-if="status === 'error' && error" class="text-center text-xs text-red-500">{{ error }}</p>
    </form>

    <div v-else-if="status === 'tokenizing'" class="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
      <IconLoader2 :size="16" class="animate-spin" /> Validando tarjeta...
    </div>

    <div v-else-if="status === 'charging'" class="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
      <IconLoader2 :size="16" class="animate-spin" /> Enviando el pago...
    </div>

    <div v-else-if="status === 'processing'" class="flex flex-col items-center gap-3 py-4 w-full">
      <!-- Requisito de marca de Mastercard: mostrar su badge de 3DS durante el paso de autenticación. -->
      <div v-if="threeDs?.currentStep === 'AUTHENTICATION'"
           class="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
        <IconShieldCheck :size="14" /> Mastercard ID Check
      </div>
      <!-- Snippet de Wompi para el challenge 3D Secure: viene de nuestro propio backend (que a
           su vez lo recibe de la API de Wompi), no de un usuario — por eso usamos srcdoc en vez
           de v-html, para aislarlo en su propio documento en lugar de inyectarlo en el DOM. -->
      <iframe v-if="threeDs?.html" :srcdoc="threeDs.html"
              class="w-full border-0 rounded-xl" style="min-height: 420px" />
      <div class="flex items-center gap-2 text-sm text-gray-500">
        <IconLoader2 :size="16" class="animate-spin" /> Confirmando el pago con tu banco...
      </div>
    </div>

    <div v-else-if="status === 'approved'" class="flex items-center justify-center gap-2 text-sm font-medium text-emerald-600 py-6">
      <IconCheck :size="16" /> Pago aprobado
    </div>

    <div v-else-if="status === 'declined'" class="flex flex-col items-center gap-3 py-4">
      <div class="flex items-center gap-2 text-sm font-medium text-red-500">
        <IconX :size="16" /> El pago no fue aprobado.
      </div>
      <button :class="retryBtnClass" @click="emit('retry')">Intentar de nuevo</button>
    </div>
  </div>
</template>
