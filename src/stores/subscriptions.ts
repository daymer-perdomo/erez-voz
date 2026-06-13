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

  async function createSubscription(userId: string, courseId: string, paypalOrderId: string) {
    if (!supabase) return { error: 'Supabase no configurado' }
    const { data, error: err } = await supabase
      .from('subscriptions')
      .upsert({
        user_id:         userId,
        course_id:       courseId,
        status:          'active',
        paypal_order_id: paypalOrderId,
        starts_at:       new Date().toISOString(),
        expires_at:      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single()
    if (err) return { error: err.message }
    if (data) subscriptions.value.push(data)
    return { error: null }
  }

  function clear() {
    subscriptions.value = []
  }

  return { subscriptions, loading, error, active, isSubscribed, fetchSubscriptions, createSubscription, clear }
})
