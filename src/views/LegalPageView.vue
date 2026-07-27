<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { IconArrowLeft } from '@tabler/icons-vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

const props = defineProps<{ slug: string }>()

type LegalPage = Database['public']['Tables']['legal_pages']['Row']

const page    = ref<LegalPage | null>(null)
const loading = ref(true)

const paragraphs = computed(() => (page.value?.content ?? '').split('\n\n').filter(Boolean))

onMounted(async () => {
  if (!supabase) { loading.value = false; return }
  const { data } = await supabase.from('legal_pages').select('*').eq('slug', props.slug).maybeSingle()
  page.value = data
  loading.value = false
})
</script>

<template>
  <div class="min-h-screen bg-white py-16 px-6">
    <div class="max-w-2xl mx-auto">
      <RouterLink to="/" class="inline-flex items-center gap-1.5 text-sm text-gray-400
                                hover:text-brand-teal transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver al inicio
      </RouterLink>

      <div v-if="loading" class="text-sm text-gray-400">Cargando...</div>

      <div v-else-if="!page" class="text-sm text-gray-400">
        Esta página todavía no tiene contenido.
      </div>

      <template v-else>
        <h1 class="font-display font-light text-3xl text-gray-900 mb-8">{{ page.title }}</h1>
        <div class="flex flex-col gap-4">
          <p v-for="(para, i) in paragraphs" :key="i" class="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
            {{ para }}
          </p>
        </div>
      </template>
    </div>
  </div>
</template>
