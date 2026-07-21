<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { IconArrowLeft, IconLock } from '@tabler/icons-vue'
import { useMaterialsStore } from '@/stores/materials'
import { useWompiCharge, type CardFields } from '@/composables/useWompiCharge'
import WompiCardForm from '@/components/ui/WompiCardForm.vue'

const route  = useRoute()
const router = useRouter()
const store  = useMaterialsStore()

const material = computed(() => store.getMaterial(route.params.id as string))
const { status, error, threeDs, acceptance, fetchAcceptanceTokens, charge, reset } = useWompiCharge('material')

onMounted(async () => {
  if (store.materials.length === 0) await store.fetchMaterials()
  fetchAcceptanceTokens()
})

watch(status, (value) => {
  if (value === 'approved' && material.value) {
    const materialId = material.value.id
    setTimeout(() => router.push(`/tienda/${materialId}`), 1800)
  }
})

function onSubmit(card: CardFields) {
  if (material.value) charge(material.value.id, card)
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-12 px-6">
    <div class="max-w-md mx-auto">
      <RouterLink :to="material ? `/tienda/${material.id}` : '/tienda'"
                  class="inline-flex items-center gap-1.5 text-sm text-gray-400
                         hover:text-brand-teal transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver
      </RouterLink>

      <div v-if="material" class="card p-8">
        <div class="flex items-center gap-1.5 text-xs font-medium tracking-[2px] uppercase
                    text-brand-mint mb-5">
          <IconLock :size="13" /> Pago seguro
        </div>
        <h1 class="font-display font-light text-2xl text-gray-900 mb-1">Confirmar compra</h1>
        <p class="text-sm text-gray-400 mb-7">Descarga inmediata del material completo al completar el pago.</p>

        <div class="bg-gray-50 rounded-xl p-4 mb-7 flex justify-between items-center">
          <div>
            <div class="text-sm font-medium text-gray-800">{{ material.title }}</div>
            <div class="text-xs text-gray-400 mt-0.5">Compra única · descarga permanente</div>
          </div>
          <div class="font-display text-2xl font-light text-gray-900">
            ${{ material.price.toLocaleString('es-CO') }}
          </div>
        </div>

        <WompiCardForm
          :amount="material.price"
          :currency="material.currency"
          :status="status"
          :error="error"
          :acceptance="acceptance"
          :three-ds="threeDs"
          @submit="onSubmit"
          @retry="reset"
        />

        <p class="text-center text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
          <IconLock :size="12" /> Pago procesado de forma segura por Wompi
        </p>
      </div>

      <div v-else class="text-center text-gray-400 py-20">Material no encontrado.</div>
    </div>
  </div>
</template>
