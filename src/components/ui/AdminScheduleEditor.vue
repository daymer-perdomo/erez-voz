<script setup lang="ts">
import { computed, ref } from 'vue'
import { IconChevronLeft, IconChevronRight, IconX } from '@tabler/icons-vue'

type Slot = { class_date: string; start_time: string; end_time: string }

const props = defineProps<{ modelValue: Slot[] }>()
const emit  = defineEmits<{ 'update:modelValue': [Slot[]] }>()

const DAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

const pendingStart = ref('18:00')
const pendingEnd   = ref('19:00')

const today = new Date()
const viewDate = ref(new Date(today.getFullYear(), today.getMonth(), 1))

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

    <!-- Mini calendario navegable -->
    <div class="border border-gray-100 rounded-xl p-3">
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
