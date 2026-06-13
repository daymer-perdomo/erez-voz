<script setup lang="ts">
defineProps<{ class?: string }>()
</script>

<template>
  <div :class="['glass-panel rounded-3xl', $props.class]">
    <slot />
  </div>
</template>
