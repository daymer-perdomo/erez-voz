import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Page = Database['public']['Tables']['custom_class_page']['Row']
type Step = Database['public']['Tables']['custom_class_steps']['Row']

export const useCustomClassPageStore = defineStore('customClassPage', () => {
  const page  = ref<Page | null>(null)
  const steps = ref<Step[]>([])
  const loading = ref(false)

  async function fetchAll() {
    if (!supabase) return
    loading.value = true
    const [{ data: pageData }, { data: stepsData }] = await Promise.all([
      supabase.from('custom_class_page').select('*').limit(1).maybeSingle(),
      supabase.from('custom_class_steps').select('*').order('display_order', { ascending: true }),
    ])
    page.value  = pageData
    steps.value = stepsData ?? []
    loading.value = false
  }

  return { page, steps, loading, fetchAll }
})
