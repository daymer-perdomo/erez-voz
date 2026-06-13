import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Course = Database['public']['Tables']['courses']['Row']

export const useCoursesStore = defineStore('courses', () => {
  const courses = ref<Course[]>([])
  const loading = ref(false)
  const error   = ref<string | null>(null)

  async function fetchCourses() {
    if (!supabase) return
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase
      .from('courses')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })
    loading.value = false
    if (err) { error.value = err.message; return }
    courses.value = data ?? []
  }

  function getCourse(id: string) {
    return courses.value.find(c => c.id === id) ?? null
  }

  return { courses, loading, error, fetchCourses, getCourse }
})
