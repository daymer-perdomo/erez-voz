<script setup lang="ts">
defineProps<{
  variant?: 'live' | 'active' | 'exclusive' | 'level'
}>()
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold',
      variant === 'live'      ? 'bg-red-50 border border-red-200 text-red-500' :
      variant === 'active'    ? 'bg-emerald-50 border border-brand-mint/40 text-brand-teal' :
      variant === 'exclusive' ? 'bg-emerald-50 text-brand-teal' :
                                'bg-gray-100 text-gray-600',
    ]"
  >
    <span v-if="variant === 'live'" class="w-1.5 h-1.5 rounded-full bg-red-500 blink" />
    <slot />
  </span>
</template>
