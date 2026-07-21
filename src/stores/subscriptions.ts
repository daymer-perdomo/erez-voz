import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type Subscription = Database['public']['Tables']['subscriptions']['Row']

export const useSubscriptionsStore = defineStore('subscriptions', () => {
  const subscriptions = ref<Subscription[]>([])
  const loading       = ref(false)
  const error         = ref<string | null>(null)

  const active = computed(() =>
    subscriptions.value.filter(s => s.status === 'active')
  )

  function isSubscribed(courseId: string) {
    return subscriptions.value.some(
      s => s.course_id === courseId && s.status === 'active'
    )
  }

  async function fetchSubscriptions(userId: string) {
    if (!supabase) return
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
    loading.value = false
    if (err) { error.value = err.message; return }
    subscriptions.value = data ?? []
  }

  function clear() {
    subscriptions.value = []
  }

  return { subscriptions, loading, error, active, isSubscribed, fetchSubscriptions, clear }
})
