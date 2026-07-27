<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { IconChevronDown, IconCheck } from '@tabler/icons-vue'

// Reemplaza al <select> nativo: su estado cerrado se puede estilizar con CSS, pero la lista
// desplegada la dibuja el sistema operativo/navegador — no hay forma de tocarla con Tailwind
// ni CSS propio. Este componente es un dropdown propio (div + botones), así que controla el
// estilo de punta a punta, incluida la lista abierta.
export interface SelectOption {
  value: string | number
  label: string
}

const props = withDefaults(defineProps<{
  modelValue: string | number
  options: SelectOption[]
  size?: 'sm' | 'md'
  accent?: 'cool' | 'warm'
}>(), {
  size: 'md',
  accent: 'cool',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
  // Se emite para que un padre pueda ocultar contenido en iframe (ej. los Smart Buttons de
  // PayPal) mientras la lista está abierta — un iframe crea su propia capa de composición y
  // se pinta por encima de cualquier z-index nuestro, así que un z-index más alto no basta.
  'update:open': [value: boolean]
}>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

const selectedLabel = computed(() => props.options.find(o => o.value === props.modelValue)?.label ?? '')

const buttonClasses = computed(() => props.size === 'sm'
  ? 'rounded-lg px-2 py-1.5 text-xs'
  : 'rounded-xl px-3 py-2.5 text-sm')

function setOpen(value: boolean) {
  open.value = value
  emit('update:open', value)
}

function select(value: string | number) {
  emit('update:modelValue', value)
  setOpen(false)
}

function onClickOutside(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) setOpen(false)
}

onMounted(() => document.addEventListener('click', onClickOutside))
onUnmounted(() => document.removeEventListener('click', onClickOutside))
</script>

<template>
  <div ref="root" class="relative">
    <button type="button" @click="setOpen(!open)"
            class="w-full flex items-center justify-between gap-2 border border-gray-200 text-left bg-white outline-none transition-colors"
            :class="[buttonClasses, open ? (accent === 'warm' ? 'border-brand-wine' : 'border-brand-mint') : 'hover:border-gray-300']">
      <span class="truncate text-gray-900">{{ selectedLabel }}</span>
      <IconChevronDown :size="size === 'sm' ? 12 : 14" class="text-gray-400 flex-shrink-0 transition-transform" :class="open ? 'rotate-180' : ''" />
    </button>

    <div v-if="open"
         class="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-gray-100 rounded-xl shadow-lg py-1">
      <button v-for="opt in options" :key="opt.value" type="button" @click="select(opt.value)"
              class="w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors"
              :class="[size === 'sm' ? 'text-xs' : 'text-sm', opt.value === modelValue
                ? (accent === 'warm' ? 'text-brand-wine font-medium bg-brand-cream' : 'text-brand-teal font-medium bg-emerald-50/60')
                : 'text-gray-700 hover:bg-gray-50']">
        <span class="truncate">{{ opt.label }}</span>
        <IconCheck v-if="opt.value === modelValue" :size="14" :class="accent === 'warm' ? 'text-brand-wine' : 'text-brand-teal'" class="flex-shrink-0" />
      </button>
    </div>
  </div>
</template>
