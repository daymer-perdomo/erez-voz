<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppNavbar from '@/components/ui/AppNavbar.vue'
import AppFooter from '@/components/ui/AppFooter.vue'
import FloatingWhatsapp from '@/components/ui/FloatingWhatsapp.vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const ownLayout  = ['aula', 'admin', 'classroom', 'session-room']
const hideFooter = ['aula', 'auth', 'admin', 'classroom', 'session-room']
</script>

<template>
  <AppNavbar v-if="!ownLayout.includes(String(route.name))" />

  <RouterView />

  <AppFooter v-if="!hideFooter.includes(String(route.name))" />

  <FloatingWhatsapp />
</template>
