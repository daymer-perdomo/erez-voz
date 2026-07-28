<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { IconBrandWhatsapp } from '@tabler/icons-vue'
import { useSiteSettingsStore } from '@/stores/siteSettings'

const siteSettings = useSiteSettingsStore()

onMounted(() => siteSettings.fetchSettings())

const link = computed(() => {
  const text = encodeURIComponent('Hola! Quiero saber más sobre eres·voz 🎤')
  return `https://wa.me/${siteSettings.whatsappNumber}?text=${text}`
})
</script>

<template>
  <a :href="link" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp"
     class="fixed bottom-6 right-6 z-40 flex items-center justify-center w-14 h-14
            rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20
            hover:scale-105 hover:shadow-xl transition-all duration-200">
    <IconBrandWhatsapp :size="30" />
  </a>
</template>
