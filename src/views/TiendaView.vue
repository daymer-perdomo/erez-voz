<script setup lang="ts">
import { onMounted } from 'vue'
import { IconShoppingBag } from '@tabler/icons-vue'
import MaterialCard from '@/components/ui/MaterialCard.vue'
import { useMaterialsStore } from '@/stores/materials'

const store = useMaterialsStore()
onMounted(() => store.fetchMaterials())
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-16 px-6">
    <div class="max-w-6xl mx-auto">
      <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                  text-brand-mint mb-3">
        <IconShoppingBag :size="14" />
        Tienda
      </div>
      <h1 class="font-display font-light text-4xl text-gray-900 mb-12">
        Material de <em class="text-brand-teal">estudio</em>
      </h1>

      <div v-if="!store.loading && store.materials.length === 0" class="text-center text-gray-400 py-20">
        Muy pronto encontrarás aquí materiales descargables.
      </div>
      <div v-else class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <MaterialCard v-for="material in store.materials" :key="material.id" :material="material" />
      </div>
    </div>
  </div>
</template>
