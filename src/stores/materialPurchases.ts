import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type MaterialPurchase = Database['public']['Tables']['material_purchases']['Row']

export const useMaterialPurchasesStore = defineStore('materialPurchases', () => {
  const purchases = ref<MaterialPurchase[]>([])
  const loading    = ref(false)
  const error      = ref<string | null>(null)

  function isOwned(materialId: string) {
    return purchases.value.some(
      p => p.material_id === materialId && p.status === 'completed'
    )
  }

  async function fetchPurchases(userId: string) {
    if (!supabase) return
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase
      .from('material_purchases')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'completed')
    loading.value = false
    if (err) { error.value = err.message; return }
    purchases.value = data ?? []
  }

  function clear() {
    purchases.value = []
  }

  return { purchases, loading, error, isOwned, fetchPurchases, clear }
})
