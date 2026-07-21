import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Material = Database['public']['Tables']['materials']['Row']

export const useMaterialsStore = defineStore('materials', () => {
  const materials = ref<Material[]>([])
  const loading   = ref(false)
  const error     = ref<string | null>(null)

  async function fetchMaterials() {
    if (!supabase) return
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase
      .from('materials')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })
    loading.value = false
    if (err) { error.value = err.message; return }
    materials.value = data ?? []
  }

  function getMaterial(id: string) {
    return materials.value.find(m => m.id === id) ?? null
  }

  return { materials, loading, error, fetchMaterials, getMaterial }
})
