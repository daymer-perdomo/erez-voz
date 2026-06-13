import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export const useAuthStore = defineStore('auth', () => {
  const user      = ref<User | null>(null)
  const session   = ref<Session | null>(null)
  const loading   = ref(false)
  const error     = ref<string | null>(null)
  const role      = ref<string>('estudiante')
  const avatarUrl = ref<string | null>(null)
  const fullName  = ref<string | null>(null)

  const isAuthenticated = computed(() => !!user.value)
  const isAdmin         = computed(() => role.value === 'admin')
  const isInstructor    = computed(() => role.value === 'instructor' || role.value === 'admin')
  const displayName     = computed(() =>
    fullName.value ?? user.value?.user_metadata?.full_name ?? user.value?.email?.split('@')[0] ?? ''
  )
  const avatarInitial = computed(() =>
    (displayName.value?.[0] ?? '?').toUpperCase()
  )

  async function fetchProfile(userId: string) {
    if (!supabase) return
    const { data } = await supabase
      .from('profiles')
      .select('role, avatar_url, full_name')
      .eq('id', userId)
      .single()
    if (data) {
      role.value      = data.role ?? 'estudiante'
      avatarUrl.value = data.avatar_url ?? null
      fullName.value  = data.full_name ?? null
    }
  }

  async function updateProfile(payload: { full_name?: string; avatar_url?: string }) {
    if (!supabase || !user.value) return { error: 'No autenticado' }
    const { error: err } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', user.value.id)
    if (err) return { error: err.message }
    if (payload.full_name  !== undefined) fullName.value  = payload.full_name
    if (payload.avatar_url !== undefined) avatarUrl.value = payload.avatar_url
    return { error: null }
  }

  async function updatePassword(newPassword: string) {
    if (!supabase) return { error: 'Supabase no configurado' }
    const { error: err } = await supabase.auth.updateUser({ password: newPassword })
    if (err) return { error: err.message }
    return { error: null }
  }

  async function uploadAvatar(file: File): Promise<{ url: string | null; error: string | null }> {
    if (!supabase || !user.value) return { url: null, error: 'No autenticado' }
    const ext  = file.name.split('.').pop()
    const path = `${user.value.id}/avatar.${ext}`
    const { error: upErr } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true })
    if (upErr) return { url: null, error: upErr.message }
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    return { url: data.publicUrl, error: null }
  }

  function setSession(s: Session | null) {
    session.value = s
    user.value    = s?.user ?? null
    if (s?.user) fetchProfile(s.user.id)
    else {
      role.value      = 'estudiante'
      avatarUrl.value = null
      fullName.value  = null
    }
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

  async function signUp(email: string, password: string, fullNameVal: string) {
    if (!supabase) return { error: 'Supabase no configurado' }
    loading.value = true
    error.value   = null
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullNameVal } },
    })
    loading.value = false
    if (err) { error.value = err.message; return { error: err.message } }
    setSession(data.session)
    return { error: null }
  }

  async function signOut() {
    if (!supabase) return
    await supabase.auth.signOut()
    user.value      = null
    session.value   = null
    avatarUrl.value = null
    fullName.value  = null
  }

  function clear() {
    user.value      = null
    session.value   = null
    role.value      = 'estudiante'
    avatarUrl.value = null
    fullName.value  = null
  }

  return {
    user, session, loading, error, role, avatarUrl, fullName,
    isAuthenticated, isAdmin, isInstructor, displayName, avatarInitial,
    setSession, signIn, signUp, signOut, clear,
    fetchProfile, updateProfile, updatePassword, uploadAvatar,
  }
})
