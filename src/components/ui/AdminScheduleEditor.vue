<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { IconChevronLeft, IconChevronRight, IconX, IconRepeat } from '@tabler/icons-vue'

type Slot = { class_date: string; start_time: string; end_time: string }

const props = defineProps<{ modelValue: Slot[]; courseEndDate?: string | null }>()
const emit  = defineEmits<{ 'update:modelValue': [Slot[]] }>()

const DAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

const pendingStart = ref('18:00')
const pendingEnd   = ref('19:00')

const today = new Date()
const viewDate = ref(new Date(today.getFullYear(), today.getMonth(), 1))

// ── Repetir el patrón del mes visible en los meses siguientes ────────────────
// En vez de un segundo calendario/selector de días (confuso: dos calendarios en
// pantalla), se reutiliza el ÚNICO calendario de abajo como fuente del patrón: el
// admin marca los días de clase de un mes ahí mismo, y este botón replica esos
// mismos números de día en cada mes siguiente hasta la fecha de fin del curso.
const recurEnd = ref(props.courseEndDate ?? '')

// Si el curso todavía no tenía fecha de finalización cuando se abrió el editor, y el
// admin la completa después en el formulario, reflejarlo acá — pero sin pisar algo que
// el admin ya haya escrito a mano en este panel.
watch(() => props.courseEndDate, (value) => {
  if (value && !recurEnd.value) recurEnd.value = value
})

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

// Días del mes actualmente visible en el calendario que ya tienen clase asignada.
const currentMonthDays = computed(() => {
  const year  = viewDate.value.getFullYear()
  const month = viewDate.value.getMonth()
  return props.modelValue
    .map(s => { const [y, m, d] = s.class_date.split('-').map(Number); return { y, m: m - 1, d } })
    .filter(x => x.y === year && x.m === month)
    .map(x => x.d)
    .sort((a, b) => a - b)
})

function repeatMonthly() {
  const days = currentMonthDays.value
  if (days.length === 0 || !recurEnd.value) return

  let year  = viewDate.value.getFullYear()
  let month = viewDate.value.getMonth()
  const [ey, em] = recurEnd.value.split('-').map(Number)

  const generated: string[] = []
  while (year < ey || (year === ey && month <= em - 1)) {
    for (const day of days) {
      if (day > daysInMonth(year, month)) continue // ej. día 31 no existe en febrero — se omite ese mes
      const iso = toISODate(new Date(year, month, day))
      if (iso <= recurEnd.value) generated.push(iso)
    }
    month++
    if (month > 11) { month = 0; year++ }
  }

  const merged = new Map(props.modelValue.map(s => [s.class_date, s]))
  for (const iso of generated) {
    if (!merged.has(iso)) merged.set(iso, { class_date: iso, start_time: pendingStart.value, end_time: pendingEnd.value })
  }
  emit('update:modelValue', Array.from(merged.values()).sort((a, b) => a.class_date.localeCompare(b.class_date)))
}

function prevMonth() { viewDate.value = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() - 1, 1) }
function nextMonth() { viewDate.value = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() + 1, 1) }

const monthLabel = computed(() =>
  viewDate.value.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
)

function toISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const selectedByDate = computed(() => {
  const map = new Map<string, Slot>()
  for (const s of props.modelValue) map.set(s.class_date, s)
  return map
})

const calendarCells = computed(() => {
  const year  = viewDate.value.getFullYear()
  const month = viewDate.value.getMonth()
  const firstOfMonth = new Date(year, month, 1)
  const firstWeekday = (firstOfMonth.getDay() + 6) % 7 // Monday-first index
  const start = new Date(year, month, 1 - firstWeekday)

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const iso  = toISODate(date)
    return {
      date, iso,
      day: date.getDate(),
      inMonth:  date.getMonth() === month,
      selected: selectedByDate.value.has(iso),
    }
  })
})

function toggleDate(iso: string) {
  if (selectedByDate.value.has(iso)) {
    emit('update:modelValue', props.modelValue.filter(s => s.class_date !== iso))
  } else {
    const next = [
      ...props.modelValue,
      { class_date: iso, start_time: pendingStart.value, end_time: pendingEnd.value },
    ].sort((a, b) => a.class_date.localeCompare(b.class_date))
    emit('update:modelValue', next)
  }
}

function removeSlot(iso: string) {
  emit('update:modelValue', props.modelValue.filter(s => s.class_date !== iso))
}

function fmtChip(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
}
</script>

<template>
  <div>
    <!-- Hora "sello": se aplica a los días que hagas clic a continuación -->
    <div class="flex items-center flex-wrap gap-2 mb-3">
      <input v-model="pendingStart" type="time"
             class="border border-gray-200 rounded-xl px-2.5 py-2 text-xs outline-none focus:border-brand-mint w-28" />
      <span class="text-xs text-gray-300">a</span>
      <input v-model="pendingEnd" type="time"
             class="border border-gray-200 rounded-xl px-2.5 py-2 text-xs outline-none focus:border-brand-mint w-28" />
      <span class="text-[11px] text-gray-400">Hora que se asigna a los días que selecciones abajo</span>
    </div>

    <!-- Único calendario navegable: marca acá los días de clase -->
    <div class="border border-gray-100 rounded-xl p-3 max-w-[280px]">
      <div class="flex items-center justify-between mb-2">
        <button type="button" @click="prevMonth"
                class="p-1 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-brand-teal transition-colors">
          <IconChevronLeft :size="15" />
        </button>
        <div class="text-xs font-medium text-gray-700 capitalize">{{ monthLabel }}</div>
        <button type="button" @click="nextMonth"
                class="p-1 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-brand-teal transition-colors">
          <IconChevronRight :size="15" />
        </button>
      </div>
      <div class="grid grid-cols-7 gap-1 mb-1">
        <div v-for="d in DAY_HEADERS" :key="d" class="text-center text-[9px] font-semibold text-gray-300 uppercase">
          {{ d }}
        </div>
      </div>
      <div class="grid grid-cols-7 gap-1">
        <button v-for="cell in calendarCells" :key="cell.iso" type="button"
                @click="toggleDate(cell.iso)"
                class="aspect-square flex items-center justify-center rounded-lg text-[11px] transition-colors"
                :class="[
                  !cell.inMonth ? 'text-gray-200 hover:bg-gray-50' : 'text-gray-600 hover:bg-gray-50',
                  cell.selected && cell.inMonth ? 'bg-brand-teal text-white font-semibold hover:bg-brand-teal' : '',
                ]">
          {{ cell.day }}
        </button>
      </div>
    </div>

    <!-- Repetir el patrón del mes visible en los meses siguientes -->
    <div class="mt-2 text-[11px]">
      <p v-if="currentMonthDays.length === 0" class="text-gray-400">
        Marca arriba los días de clase de un mes para poder repetirlos cada mes.
      </p>
      <div v-else class="flex items-center flex-wrap gap-2">
        <span class="flex items-center gap-1 text-gray-500">
          <IconRepeat :size="13" class="text-brand-teal" />
          Repetir los días {{ currentMonthDays.join(', ') }} de cada mes hasta
        </span>
        <input v-model="recurEnd" type="date"
               class="border border-gray-200 rounded-xl px-2 py-1.5 text-xs outline-none focus:border-brand-mint" />
        <button type="button" @click="repeatMonthly" :disabled="!recurEnd"
                class="btn-primary text-xs px-3 py-1.5 disabled:opacity-40">
          Repetir
        </button>
      </div>
    </div>

    <!-- Fechas seleccionadas (puede incluir varios meses) -->
    <div v-if="modelValue.length > 0" class="flex flex-wrap gap-1.5 mt-3">
      <span v-for="slot in modelValue" :key="slot.class_date"
            class="inline-flex items-center gap-1.5 text-[11px] bg-emerald-50 text-brand-teal
                   border border-brand-mint/30 rounded-full pl-2.5 pr-1.5 py-1">
        {{ fmtChip(slot.class_date) }} · {{ slot.start_time }}
        <button type="button" @click="removeSlot(slot.class_date)" class="hover:text-red-500 transition-colors">
          <IconX :size="11" />
        </button>
      </span>
    </div>
    <p v-else class="text-xs text-gray-300 mt-3">Sin fechas seleccionadas todavía.</p>
  </div>
</template>
