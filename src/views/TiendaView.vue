<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { IconShoppingBag, IconFileTypePdf } from '@tabler/icons-vue'
import MaterialCard from '@/components/ui/MaterialCard.vue'
import { useMaterialsStore } from '@/stores/materials'

const store = useMaterialsStore()
onMounted(() => store.fetchMaterials())

const materialSkeletonCount = computed(() => {
  const count = store.materials.length
  if (count === 0) return 0
  return (3 - (count % 3)) % 3
})
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-16 px-6">
    <div class="max-w-6xl mx-auto">
      <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                  text-brand-mint mb-3">
        <IconShoppingBag :size="14" />
        Tienda
      </div>
      <h1 class="font-display font-light text-4xl text-gray-900 mb-3">
        Material de <em class="text-brand-teal">estudio</em>
      </h1>
      <p class="text-gray-400 text-sm mb-12 max-w-md leading-relaxed">
        Guías y cartillas descargables creadas por nuestras instructoras para acompañar tu práctica vocal.
      </p>

      <div v-if="!store.loading && store.materials.length === 0" class="text-center text-gray-400 py-20">
        Muy pronto encontrarás aquí materiales descargables.
      </div>
      <div v-else class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <MaterialCard v-for="material in store.materials" :key="material.id" :material="material" />

        <!-- Skeleton placeholders to complete the row while more materials are on the way -->
        <div v-for="n in materialSkeletonCount" :key="`skeleton-${n}`"
             class="p-6 flex flex-col gap-4 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/60">
          <div class="h-36 rounded-xl bg-gray-100 flex items-center justify-center">
            <IconFileTypePdf :size="28" class="text-gray-300" />
          </div>
          <div>
            <span class="text-xs font-semibold uppercase tracking-wider text-gray-400 bg-gray-100 px-2.5 py-0.5 rounded-full">
              Próximamente
            </span>
          </div>
          <div>
            <h3 class="font-display text-lg font-medium text-gray-400 mb-1">Nuevo material en camino</h3>
            <p class="text-sm text-gray-400 leading-relaxed">Estamos preparando más contenido descargable para ti.</p>
          </div>
          <div class="mt-auto inline-flex items-center justify-center gap-2 text-sm font-medium
                      text-gray-300 border border-dashed border-gray-200 rounded-full px-6 py-3">
            Muy pronto
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
