import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Instructor = Database['public']['Tables']['instructors']['Row']

export const useInstructorsStore = defineStore('instructors', () => {
  const instructors = ref<Instructor[]>([])
  const loading     = ref(false)
  const error       = ref<string | null>(null)

  async function fetchInstructors() {
    if (!supabase) return
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase
      .from('instructors')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
    loading.value = false
    if (err) { error.value = err.message; return }
    instructors.value = data ?? []
  }

  return { instructors, loading, error, fetchInstructors }
})
