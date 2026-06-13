<script setup lang="ts">
defineProps<{
  variant?: 'primary' | 'dark' | 'ghost'
  size?: 'sm' | 'md'
  type?: 'button' | 'submit'
}>()
</script>

<template>
  <button
    :type="type ?? 'button'"
    :class="[
      variant === 'primary' ? 'btn-primary' :
      variant === 'dark'    ? 'btn-dark'    : 'btn-ghost',
      size === 'sm' ? '!px-4 !py-2 !text-xs' : '',
    ]"
  >
    <slot />
  </button>
</template>
