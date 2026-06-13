import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export const useAuthStore = defineStore('auth', () => {
  const user    = ref<User | null>(null)
  const session = ref<Session | null>(null)
  const loading = ref(false)
  const error   = ref<string | null>(null)
  const role    = ref<string>('estudiante')

  const isAuthenticated = computed(() => !!user.value)
  const isAdmin         = computed(() => role.value === 'admin')
  const isInstructor    = computed(() => role.value === 'instructor' || role.value === 'admin')
  const displayName     = computed(() =>
    user.value?.user_metadata?.full_name ?? user.value?.email?.split('@')[0] ?? ''
  )
  const avatarInitial = computed(() =>
    (displayName.value?.[0] ?? '?').toUpperCase()
  )

  async function fetchRole(userId: string) {
    if (!supabase) return
    const { data } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()
    if (data?.role) role.value = data.role
  }

  function setSession(s: Session | null) {
    session.value = s
    user.value    = s?.user ?? null
    if (s?.user) fetchRole(s.user.id)
    else role.value = 'estudiante'
  }

  async function signIn(email: string, password: string) {
    if (!supabase) return { error: 'Supabase no configurado' }
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase.auth.signInWithPassword({ email, password })
    loading.value = false
    if (err) { error.value = err.message; return { error: err.message } }
    setSession(data.session)
    return { error: null }
  }

  async function signUp(email: string, password: string, fullName: string) {
    if (!supabase) return { error: 'Supabase no configurado' }
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    loading.value = false
    if (err) { error.value = err.message; return { error: err.message } }
    setSession(data.session)
    return { error: null }
  }

  async function signOut() {
    if (!supabase) return
    await supabase.auth.signOut()
    user.value    = null
    session.value = null
  }

  function clear() {
    user.value    = null
    session.value = null
    role.value    = 'estudiante'
  }

  return {
    user, session, loading, error, role,
    isAuthenticated, isAdmin, isInstructor, displayName, avatarInitial,
    setSession, signIn, signUp, signOut, clear,
  }
})
