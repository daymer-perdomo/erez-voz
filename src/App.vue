<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppNavbar from '@/components/ui/AppNavbar.vue'
import AppFooter from '@/components/ui/AppFooter.vue'
import { useRoute } from 'vue-router'

const route = useRoute()

// Aula tiene su propio layout completo, no necesita footer
const hideFooter = ['aula', 'auth']
</script>

<template>
  <AppNavbar />
  <RouterView />
  <AppFooter v-if="!hideFooter.includes(String(route.name))" />
</template>
