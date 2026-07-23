<script setup lang="ts">
import { computed, ref } from 'vue'
import { IconChevronLeft, IconChevronRight, IconCalendarEvent, IconClock, IconFlagCheck, IconRepeat } from '@tabler/icons-vue'

type Slot = { class_date: string; start_time: string; end_time: string | null }

const props = defineProps<{ schedules: Slot[]; endDate?: string | null }>()

function fmtEndDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

const sortedSchedules = computed(() => [...props.schedules].sort((a, b) => a.class_date.localeCompare(b.class_date)))
const firstScheduleDate = computed(() => sortedSchedules.value[0]?.class_date ?? null)

// Detecta si las clases caen siempre en los mismos días del mes (ej. día 5 y 20 en TODOS
// los meses con clase) — solo entonces tiene sentido explicarlo como "cada mes". Si el
// horario tiene fechas sueltas o irregulares, no se afirma un patrón que no existe.
const monthlyPatternDays = computed(() => {
  const byMonth = new Map<string, number[]>()
  for (const s of props.schedules) {
    const [y, m, d] = s.class_date.split('-').map(Number)
    const key = `${y}-${m}`
    if (!byMonth.has(key)) byMonth.set(key, [])
    byMonth.get(key)!.push(d)
  }
  const months = [...byMonth.keys()]
  if (months.length < 2) return null // un solo mes no alcanza para hablar de "cada mes"

  const reference = [...byMonth.get(months[0])!].sort((a, b) => a - b)
  const allMatch = months.every(key => {
    const days = [...byMonth.get(key)!].sort((a, b) => a - b)
    return days.length === reference.length && days.every((d, i) => d === reference[i])
  })
  return allMatch ? reference : null
})

function fmtDaysList(days: number[]) {
  if (days.length === 1) return `el día ${days[0]}`
  return `los días ${days.slice(0, -1).join(', ')} y ${days[days.length - 1]}`
}

// Si todas las clases usan la misma hora, se puede incluir en la frase del patrón — si
// varía entre fechas, mejor no generalizar y dejar que el detalle de abajo lo aclare.
const uniformTime = computed(() => {
  if (props.schedules.length === 0) return null
  const [first] = props.schedules
  const allSame = props.schedules.every(s => s.start_time === first.start_time && s.end_time === first.end_time)
  return allSame ? first : null
})

const DAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

const today = new Date()

// Jump straight to the month of the earliest scheduled class, if any —
// otherwise a course scheduled a few months out would open on an empty view.
function initialViewDate() {
  if (props.schedules.length === 0) return new Date(today.getFullYear(), today.getMonth(), 1)
  const earliest = [...props.schedules].sort((a, b) => a.class_date.localeCompare(b.class_date))[0]
  const [y, m] = earliest.class_date.split('-').map(Number)
  return new Date(y, m - 1, 1)
}

const viewDate = ref(initialViewDate())

function prevMonth() {
  viewDate.value = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() - 1, 1)
}
function nextMonth() {
  viewDate.value = new Date(viewDate.value.getFullYear(), viewDate.value.getMonth() + 1, 1)
}

const monthLabel = computed(() =>
  viewDate.value.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
)

function toISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const slotsByDate = computed(() => {
  const map = new Map<string, Slot>()
  for (const s of props.schedules) map.set(s.class_date, s)
  return map
})

const calendarCells = computed(() => {
  const year  = viewDate.value.getFullYear()
  const month = viewDate.value.getMonth()
  const firstOfMonth  = new Date(year, month, 1)
  const firstWeekday  = (firstOfMonth.getDay() + 6) % 7 // Monday-first index
  const start = new Date(year, month, 1 - firstWeekday)

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const iso  = toISODate(date)
    return {
      date, iso,
      day: date.getDate(),
      inMonth:  date.getMonth() === month,
      hasClass: slotsByDate.value.has(iso),
      isToday:  date.toDateString() === today.toDateString(),
    }
  })
})

function fmtTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
}

const legend = computed(() =>
  [...props.schedules]
    .sort((a, b) => a.class_date.localeCompare(b.class_date))
    .map(s => ({
      label: fmtDate(s.class_date),
      time:  s.end_time ? `${fmtTime(s.start_time)} – ${fmtTime(s.end_time)}` : fmtTime(s.start_time),
    }))
)
</script>

<template>
  <div class="rounded-2xl border border-gray-100 bg-white p-5">
    <div class="flex items-center gap-2 text-xs font-medium tracking-[1.5px] uppercase text-brand-mint mb-4">
      <IconCalendarEvent :size="14" /> Horario de clases
    </div>

    <!-- Resumen en palabras: patrón de días, primera clase y fecha de finalización -->
    <div class="flex flex-col gap-1.5 text-xs text-gray-600 bg-gray-50 rounded-xl px-3.5 py-3 mb-4">
      <div v-if="monthlyPatternDays" class="flex items-start gap-1.5">
        <IconRepeat :size="14" class="text-brand-teal flex-shrink-0 mt-0.5" />
        <span>
          Este curso tiene clases {{ fmtDaysList(monthlyPatternDays) }} de cada mes<template v-if="uniformTime">, de
          <strong class="text-gray-800">{{ fmtTime(uniformTime.start_time) }}</strong><template v-if="uniformTime.end_time"> a <strong class="text-gray-800">{{ fmtTime(uniformTime.end_time) }}</strong></template></template>.
        </span>
      </div>
      <div v-if="firstScheduleDate" class="flex items-center gap-1.5">
        <IconCalendarEvent :size="14" class="text-brand-teal flex-shrink-0" />
        Primera clase: <strong class="text-gray-800 capitalize">{{ fmtDate(firstScheduleDate) }}</strong>
      </div>
      <div v-if="endDate" class="flex items-center gap-1.5">
        <IconFlagCheck :size="14" class="text-brand-teal flex-shrink-0" />
        Este curso finaliza el <strong class="text-gray-800 capitalize">{{ fmtEndDate(endDate) }}</strong>
      </div>
    </div>

    <!-- Month nav -->
    <div class="flex items-center justify-between mb-3">
      <button @click="prevMonth" class="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-brand-teal transition-colors">
        <IconChevronLeft :size="16" />
      </button>
      <div class="text-sm font-medium text-gray-800 capitalize">{{ monthLabel }}</div>
      <button @click="nextMonth" class="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50 hover:text-brand-teal transition-colors">
        <IconChevronRight :size="16" />
      </button>
    </div>

    <!-- Weekday header -->
    <div class="grid grid-cols-7 gap-1 mb-1">
      <div v-for="d in DAY_HEADERS" :key="d"
           class="text-center text-[10px] font-semibold text-gray-300 uppercase py-1">
        {{ d }}
      </div>
    </div>

    <!-- Day grid -->
    <div class="grid grid-cols-7 gap-1">
      <div v-for="cell in calendarCells" :key="cell.iso"
           class="aspect-square flex items-center justify-center rounded-lg text-xs relative"
           :class="[
             !cell.inMonth ? 'text-gray-200' : cell.hasClass ? 'text-brand-teal font-semibold' : 'text-gray-500',
             cell.hasClass && cell.inMonth ? 'bg-emerald-50' : '',
             cell.isToday ? 'ring-2 ring-brand-mint/50' : '',
           ]">
        {{ cell.day }}
        <span v-if="cell.hasClass && cell.inMonth"
              class="absolute bottom-0.5 w-1 h-1 rounded-full bg-brand-teal" />
      </div>
    </div>

    <!-- Legend -->
    <div v-if="legend.length > 0" class="flex flex-col gap-2 mt-4 pt-4 border-t border-gray-50">
      <div v-for="(item, i) in legend" :key="i"
           class="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-gray-500">
        <span class="w-1.5 h-1.5 rounded-full bg-brand-teal flex-shrink-0" />
        <span class="font-medium text-gray-700 capitalize">{{ item.label }}</span>
        <span class="flex items-center gap-1 whitespace-nowrap">
          <IconClock :size="11" class="text-gray-300" /> {{ item.time }}
        </span>
      </div>
    </div>
  </div>
</template>
