<script setup lang="ts">
import { ref } from 'vue'
import {
  IconShare2, IconBrandWhatsapp, IconBrandFacebook, IconBrandX,
  IconLink, IconCheck, IconDownload, IconLoader2,
} from '@tabler/icons-vue'
import { useShare } from '@/composables/useShare'
import { useShareCard, type ShareCardData } from '@/composables/useShareCard'

const props = withDefaults(defineProps<{
  url: string
  title: string
  text: string
  accent?: 'cool' | 'warm'
  cardData?: ShareCardData
}>(), {
  accent: 'cool',
})

const { fallbackOpen, copied, share, closeFallback, whatsappLink, facebookLink, xLink, copyLink } = useShare()
const { download } = useShareCard()
const downloadingCard = ref(false)

function onShareClick() {
  share({ url: props.url, title: props.title, text: props.text })
}

async function onDownloadCard() {
  if (!props.cardData || downloadingCard.value) return
  downloadingCard.value = true
  await download(props.cardData, `${props.cardData.kind}-eres-voz.png`)
  downloadingCard.value = false
}

const ringColor = props.accent === 'warm' ? 'focus:border-brand-wine' : 'focus:border-brand-mint'
const accentText = props.accent === 'warm' ? 'text-brand-wine' : 'text-brand-teal'
</script>

<template>
  <div class="relative inline-block">
    <button type="button" @click="onShareClick"
            class="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-full
                   border border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50
                   transition-colors duration-150">
      <IconShare2 :size="16" />
      Compartir
    </button>

    <div v-if="fallbackOpen" class="fixed inset-0 z-40" @click="closeFallback" />

    <Transition name="fade-down">
      <div v-if="fallbackOpen" @click.stop
           class="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-lg
                  border border-gray-100 py-1.5 z-50">
        <a :href="whatsappLink({ url, title, text })" target="_blank" rel="noopener" @click="closeFallback"
           class="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
          <IconBrandWhatsapp :size="17" class="text-green-500" /> WhatsApp
        </a>
        <a :href="facebookLink({ url, title, text })" target="_blank" rel="noopener" @click="closeFallback"
           class="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
          <IconBrandFacebook :size="17" class="text-blue-500" /> Facebook
        </a>
        <a :href="xLink({ url, title, text })" target="_blank" rel="noopener" @click="closeFallback"
           class="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
          <IconBrandX :size="17" class="text-gray-900" /> X
        </a>
        <button type="button" @click="copyLink({ url, title, text })"
                class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700
                       hover:bg-gray-50 transition-colors" :class="ringColor">
          <IconCheck v-if="copied" :size="17" class="text-emerald-500" />
          <IconLink v-else :size="17" class="text-gray-400" />
          {{ copied ? 'Enlace copiado' : 'Copiar enlace' }}
        </button>

        <template v-if="cardData">
          <div class="border-t border-gray-50 my-1" />
          <button type="button" @click="onDownloadCard" :disabled="downloadingCard"
                  class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700
                         hover:bg-gray-50 transition-colors disabled:opacity-60">
            <IconLoader2 v-if="downloadingCard" :size="17" class="animate-spin" :class="accentText" />
            <IconDownload v-else :size="17" :class="accentText" />
            {{ downloadingCard ? 'Generando imagen...' : 'Descargar imagen para Instagram' }}
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.fade-down-enter-active,
.fade-down-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.fade-down-enter-from,
.fade-down-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
