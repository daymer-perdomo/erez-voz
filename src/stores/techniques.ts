import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Group = Database['public']['Tables']['technique_groups']['Row']
type Item  = Database['public']['Tables']['technique_items']['Row']

export type TechniqueGroupWithItems = Group & { items: Item[] }

export const useTechniquesStore = defineStore('techniques', () => {
  const groups  = ref<TechniqueGroupWithItems[]>([])
  const loading = ref(false)
  const error   = ref<string | null>(null)

  async function fetchGroups() {
    if (!supabase) return
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase
      .from('technique_groups')
      .select('*, items:technique_items(*)')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('display_order', { referencedTable: 'technique_items', ascending: true })
    loading.value = false
    if (err) { error.value = err.message; return }
    groups.value = (data ?? []) as unknown as TechniqueGroupWithItems[]
  }

  return { groups, loading, error, fetchGroups }
})
