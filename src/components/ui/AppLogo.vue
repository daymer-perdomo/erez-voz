<script setup lang="ts">
defineProps<{
  height?: number
  white?: boolean
}>()
</script>

<template>
  <img
    src="/assets/logo.svg"
    alt="eres·voz"
    :height="height ?? 32"
    :style="[
      { height: (height ?? 32) + 'px', width: 'auto' },
      white ? { filter: 'brightness(0) invert(1)' } : {}
    ]"
    draggable="false"
  />
</template>
