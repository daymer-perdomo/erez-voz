<script setup lang="ts">
import { useRouter } from 'vue-router'
import { IconArrowRight, IconFileTypePdf, IconFiles } from '@tabler/icons-vue'
import type { Database } from '@/types/database'

type Material = Database['public']['Tables']['materials']['Row']

const props  = defineProps<{ material: Material }>()
const router = useRouter()

function view() {
  router.push(`/tienda/${props.material.id}`)
}
</script>

<template>
  <div class="card p-6 flex flex-col gap-4 hover:border-brand-wine/30 hover:shadow-lg transition-all duration-200 cursor-pointer"
       @click="view">
    <!-- Cover -->
    <div class="h-36 rounded-xl overflow-hidden bg-gradient-to-br from-brand-cream to-brand-salmon-soft flex items-center justify-center">
      <img v-if="material.cover_url" :src="material.cover_url" :alt="material.title"
           class="w-full h-full object-cover" />
      <IconFileTypePdf v-else :size="40" class="text-brand-wine opacity-50" />
    </div>

    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="text-xs font-semibold uppercase tracking-wider text-brand-coffee bg-brand-cream
                     px-2.5 py-0.5 rounded-full flex items-center gap-1">
          <IconFileTypePdf :size="12" /> PDF
        </span>
        <span v-if="material.page_count" class="text-xs font-medium text-stone-400 bg-stone-100
                     px-2.5 py-0.5 rounded-full flex items-center gap-1">
          <IconFiles :size="12" /> {{ material.page_count }} páginas
        </span>
      </div>
      <span class="font-display text-xl font-light text-gray-900">
        ${{ Number(material.price).toLocaleString('es-CO') }}
        <span class="text-sm text-gray-400">{{ material.currency }}</span>
      </span>
    </div>

    <div>
      <h3 class="font-display text-lg font-medium text-gray-900 mb-1">{{ material.title }}</h3>
      <p v-if="material.description" class="text-sm text-gray-500 leading-relaxed line-clamp-2">
        {{ material.description }}
      </p>
    </div>

    <button class="mt-auto inline-flex items-center justify-between gap-2 bg-brand-wine text-white
                   font-semibold px-6 py-3 rounded-full transition-all duration-200
                   hover:bg-brand-coffee active:scale-95 text-sm group" @click.stop="view">
      Ver material
      <IconArrowRight :size="16" class="group-hover:translate-x-1 transition-transform" />
    </button>
  </div>
</template>
