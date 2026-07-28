<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import {
  IconArrowLeft, IconFileTypePdf, IconLock,
  IconDownload, IconLoader2, IconExternalLink,
} from '@tabler/icons-vue'
import { useMaterialsStore } from '@/stores/materials'
import { useMaterialPurchasesStore } from '@/stores/materialPurchases'
import { useAuthStore } from '@/stores/auth'
import { supabase } from '@/lib/supabase'
import ShareButton from '@/components/ui/ShareButton.vue'

const route     = useRoute()
const store     = useMaterialsStore()
const purchases = useMaterialPurchasesStore()
const auth      = useAuthStore()

const materialId = computed(() => route.params.id as string)
const material    = computed(() => store.getMaterial(materialId.value))
const isOwned      = computed(() => purchases.isOwned(materialId.value))

const shareUrl = computed(() =>
  `https://kgvzgrpldkhtxfjtucii.supabase.co/functions/v1/share-preview?type=material&id=${materialId.value}`,
)
const shareCardData = computed(() => material.value ? {
  kind: 'material' as const,
  title: material.value.title,
  subtitle: `$${material.value.price} ${material.value.currency}`,
  coverUrl: material.value.cover_url,
} : undefined)

const downloading = ref(false)
const downloadError = ref<string | null>(null)

onMounted(async () => {
  if (store.materials.length === 0) await store.fetchMaterials()
  if (auth.user && purchases.purchases.length === 0) await purchases.fetchPurchases(auth.user.id)
})

async function downloadFull() {
  if (!supabase || !material.value?.file_path) return
  downloading.value   = true
  downloadError.value = null
  const { data, error } = await supabase.storage
    .from('materials')
    .createSignedUrl(material.value.file_path, 120)
  downloading.value = false
  if (error || !data?.signedUrl) {
    downloadError.value = 'No se pudo generar el enlace de descarga.'
    return
  }
  window.open(data.signedUrl, '_blank')
}
</script>

<template>
  <div class="min-h-screen bg-brand-cream py-12 px-6">
    <div class="max-w-3xl mx-auto">
      <RouterLink to="/tienda" class="inline-flex items-center gap-1.5 text-sm text-gray-400
                                      hover:text-brand-wine transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver a la tienda
      </RouterLink>

      <div v-if="material" class="card p-6 sm:p-8 overflow-hidden">
        <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div class="min-w-0">
            <span class="text-xs font-semibold uppercase tracking-wider text-brand-coffee
                         bg-brand-cream px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
              <IconFileTypePdf :size="12" /> PDF
            </span>
            <h1 class="font-display font-light text-2xl sm:text-3xl text-gray-900 mt-3 break-words">{{ material.title }}</h1>
          </div>
          <div class="text-right flex-shrink-0">
            <div class="font-display text-3xl font-light text-gray-900">${{ material.price }}</div>
            <div class="text-xs text-gray-400">{{ material.currency }}</div>
          </div>
        </div>

        <div class="flex justify-end mb-4">
          <ShareButton :url="shareUrl" :title="material.title"
            :text="`Mira este material en eres·voz: ${material.title}`"
            :card-data="shareCardData" accent="warm" />
        </div>

        <p v-if="material.description" class="text-gray-500 leading-relaxed mb-6 font-light">
          {{ material.description }}
        </p>

        <div v-if="material.page_count" class="text-sm text-gray-400 mb-6">
          {{ material.page_count }} páginas · vista previa gratuita de las primeras {{ material.preview_pages }}
        </div>

        <!-- Vista previa -->
        <div class="mb-8">
          <div class="text-xs font-medium text-gray-600 mb-2 flex items-center justify-between">
            <span>Vista previa</span>
            <a v-if="material.preview_url" :href="material.preview_url" target="_blank"
               class="text-brand-coffee hover:underline flex items-center gap-1">
              Abrir en pestaña nueva <IconExternalLink :size="12" />
            </a>
          </div>
          <iframe v-if="material.preview_url"
                  :src="material.preview_url"
                  class="w-full h-[60vh] min-h-[360px] max-h-[650px] rounded-xl border border-gray-100 bg-gray-50" />
          <div v-else class="w-full h-64 rounded-xl border border-dashed border-brand-salmon-soft bg-white/50
                              flex items-center justify-center text-sm text-stone-400 text-center px-6">
            La vista previa aún no está disponible para este material.
          </div>
        </div>

        <!-- Acceso -->
        <div v-if="isOwned" class="flex flex-col gap-3">
          <div class="bg-brand-cream border border-brand-salmon/40 rounded-xl
                      p-4 text-sm text-brand-wine font-medium text-center">
            Ya tienes este material
          </div>
          <button @click="downloadFull" :disabled="downloading"
                  class="inline-flex items-center justify-center gap-2 bg-brand-wine text-white
                         font-semibold px-6 py-3 rounded-full transition-all duration-200
                         hover:bg-brand-coffee active:scale-95 w-full disabled:opacity-60">
            <IconLoader2 v-if="downloading" :size="16" class="animate-spin" />
            <IconDownload v-else :size="16" />
            {{ downloading ? 'Preparando descarga...' : 'Descargar PDF completo' }}
          </button>
          <p v-if="downloadError" class="text-xs text-red-500 text-center">{{ downloadError }}</p>
        </div>
        <RouterLink v-else :to="`/tienda/${material.id}/checkout`" class="flex sm:justify-end">
          <button class="inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2
                         bg-brand-wine text-white font-medium text-sm px-5 py-2.5 rounded-full
                         transition-all duration-200 hover:bg-brand-coffee active:scale-95 w-full sm:w-auto">
            <span class="inline-flex items-center gap-2">
              <IconLock :size="15" class="flex-shrink-0" /> Comprar y descargar
            </span>
            <span class="hidden sm:inline">—</span>
            <span class="text-xs sm:text-sm opacity-90 sm:opacity-100">${{ material.price }} {{ material.currency }}</span>
          </button>
        </RouterLink>
      </div>

      <div v-else class="text-center text-gray-400 py-20">Material no encontrado.</div>
    </div>
  </div>
</template>
