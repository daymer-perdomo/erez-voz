<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  IconUsers, IconLoader2, IconCheck, IconAlertCircle,
  IconLock, IconArrowRight, IconCreditCard,
} from '@tabler/icons-vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionsStore } from '@/stores/subscriptions'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const subs   = useSubscriptionsStore()

const slug = route.params.slug as string

type ClassInfo = {
  id: string
  title: string
  description: string | null
  course_id: string | null
  course: { id: string; title: string; price: number; currency: string; cover_url: string | null } | null
}

const classInfo = ref<ClassInfo | null>(null)
const loading   = ref(true)
const joining   = ref(false)
const error     = ref<string | null>(null)
const joined    = ref(false)

// After fetching class, one of these states is set:
// 'join'    → user has subscription (or class has no course) → can join
// 'pay'     → user needs to pay
// 'guest'   → not authenticated
const viewState = ref<'join' | 'pay' | 'guest' | null>(null)

onMounted(async () => {
  if (!supabase) { error.value = 'Servicio no disponible'; loading.value = false; return }

  console.log('[ClassJoin] slug:', slug)
  console.log('[ClassJoin] supabase:', !!supabase)

  const { data, error: err } = await supabase
    .from('group_classes')
    .select('id, title, description, is_active, course_id')
    .eq('slug', slug)
    .maybeSingle()

  console.log('[ClassJoin] data:', data, 'err:', err)

  if (err) {
    loading.value = false
    console.error('[ClassJoin] group_classes error:', err)
    error.value = 'Error al verificar el enlace. Intenta de nuevo.'
    return
  }
  if (!data) {
    loading.value = false
    error.value = 'El enlace de clase no existe o fue eliminado.'
    return
  }
  if (!data.is_active) {
    loading.value = false
    error.value = 'Esta clase está temporalmente desactivada.'
    return
  }

  // Fetch associated course separately (avoids FK join cache issues)
  let course: ClassInfo['course'] = null
  if (data.course_id) {
    const { data: cd } = await supabase
      .from('courses')
      .select('id, title, price, currency, cover_url')
      .eq('id', data.course_id)
      .single()
    course = cd ?? null
  }

  loading.value = false
  classInfo.value = { id: data.id, title: data.title, description: data.description, course_id: data.course_id, course }

  if (!auth.isAuthenticated) {
    viewState.value = 'guest'
    return
  }

  await resolveState()
})

async function resolveState() {
  if (!classInfo.value) return

  // No course attached → free to join
  if (!classInfo.value.course_id) {
    viewState.value = 'join'
    return
  }

  // Load subscriptions if not already loaded
  if (auth.user && subs.active.length === 0 && !subs.loading) {
    await subs.fetchSubscriptions(auth.user.id)
  }

  const hasAccess = subs.active.some(s => s.course_id === classInfo.value!.course_id)
  viewState.value = hasAccess ? 'join' : 'pay'
}

async function joinClass() {
  if (!supabase || !auth.user || !classInfo.value) return
  joining.value = true

  const { error: err } = await supabase
    .from('group_class_members')
    .upsert(
      { class_id: classInfo.value.id, user_id: auth.user.id },
      { onConflict: 'class_id,user_id', ignoreDuplicates: true }
    )

  joining.value = false

  if (err) { error.value = err.message; return }

  joined.value = true
  setTimeout(() => router.push('/aula'), 1500)
}

function goToCheckout() {
  if (!classInfo.value?.course_id) return
  router.push(`/checkout/${classInfo.value.course_id}?returnTo=/clase/${slug}`)
}

function goToAuth() {
  router.push(`/auth?join=${slug}`)
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-white via-emerald-50/30 to-gray-50
              flex items-center justify-center px-6 py-12">
    <div class="w-full max-w-sm">

      <div class="font-display text-3xl font-semibold text-gray-900 mb-8 text-center">
        eres<span class="text-brand-mint">·</span>voz
      </div>

      <!-- Loading -->
      <div v-if="loading" class="card p-10 flex flex-col items-center gap-3">
        <IconLoader2 :size="28" class="text-brand-mint animate-spin" />
        <p class="text-sm text-gray-400">Verificando enlace...</p>
      </div>

      <!-- Error -->
      <div v-else-if="error" class="card p-8 flex flex-col items-center gap-4 text-center">
        <div class="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center">
          <IconAlertCircle :size="26" class="text-red-400" />
        </div>
        <p class="text-sm text-gray-500">{{ error }}</p>
      </div>

      <!-- Joined -->
      <div v-else-if="joined" class="card p-8 flex flex-col items-center gap-4 text-center">
        <div class="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center">
          <IconCheck :size="26" class="text-brand-teal" />
        </div>
        <div>
          <h2 class="font-display text-lg font-medium text-gray-900 mb-1">¡Te uniste!</h2>
          <p class="text-sm text-gray-400">Entrando a tu aula...</p>
        </div>
      </div>

      <template v-else-if="classInfo">

        <!-- Class header (shared) -->
        <div class="card p-6 mb-4 flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100
                      flex items-center justify-center flex-shrink-0">
            <IconUsers :size="22" class="text-brand-teal" />
          </div>
          <div class="min-w-0">
            <p class="text-[10px] font-semibold uppercase tracking-widest text-brand-mint mb-0.5">
              Clase grupal
            </p>
            <h1 class="font-display text-lg font-medium text-gray-900 truncate">
              {{ classInfo.title }}
            </h1>
            <p v-if="classInfo.description" class="text-xs text-gray-400 mt-0.5 line-clamp-2">
              {{ classInfo.description }}
            </p>
          </div>
        </div>

        <!-- STATE: guest (not authenticated) -->
        <div v-if="viewState === 'guest'" class="card p-6 flex flex-col gap-4">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-gray-50 flex items-center justify-center flex-shrink-0">
              <IconLock :size="17" class="text-gray-400" />
            </div>
            <div>
              <p class="text-sm font-semibold text-gray-900">Inicia sesión para continuar</p>
              <p class="text-xs text-gray-400">Necesitas una cuenta para unirte a la clase.</p>
            </div>
          </div>
          <button class="btn-primary justify-center" @click="goToAuth">
            <IconArrowRight :size="16" />
            Iniciar sesión / Registrarse
          </button>
        </div>

        <!-- STATE: pay (needs subscription) -->
        <div v-else-if="viewState === 'pay'" class="card p-6 flex flex-col gap-5">
          <div>
            <p class="text-xs font-semibold uppercase tracking-widest text-brand-mint mb-1">
              Suscripción requerida
            </p>
            <p class="text-sm text-gray-500 leading-relaxed">
              Para unirte a esta clase necesitas suscribirte al curso asociado.
            </p>
          </div>

          <!-- Course card -->
          <div v-if="classInfo.course"
               class="rounded-xl border border-gray-100 overflow-hidden bg-gray-50/60">
            <div class="h-28 bg-gradient-to-br from-emerald-50 to-teal-100 overflow-hidden">
              <img v-if="classInfo.course.cover_url"
                   :src="classInfo.course.cover_url"
                   class="w-full h-full object-cover" />
              <div v-else class="w-full h-full flex items-center justify-center">
                <span class="font-display text-4xl font-light italic text-brand-teal opacity-40">♪</span>
              </div>
            </div>
            <div class="px-4 py-3 flex items-center justify-between gap-3">
              <p class="text-sm font-semibold text-gray-900 truncate">{{ classInfo.course.title }}</p>
              <div class="text-right flex-shrink-0">
                <div class="font-display text-xl font-light text-gray-900">
                  ${{ Number(classInfo.course.price).toLocaleString('es-CO') }}
                </div>
                <div class="text-[10px] text-gray-400">{{ classInfo.course.currency }}</div>
              </div>
            </div>
          </div>

          <button class="btn-primary justify-center" @click="goToCheckout">
            <IconCreditCard :size="16" />
            Suscribirme al curso
          </button>
        </div>

        <!-- STATE: join (has access) -->
        <div v-else-if="viewState === 'join'" class="card p-6 flex flex-col gap-4">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
              <IconCheck :size="17" class="text-brand-teal" />
            </div>
            <div>
              <p class="text-sm font-semibold text-gray-900">¡Tienes acceso!</p>
              <p class="text-xs text-gray-400">Tu suscripción está activa para esta clase.</p>
            </div>
          </div>
          <button class="btn-primary justify-center" :disabled="joining" @click="joinClass">
            <IconLoader2 v-if="joining" :size="16" class="animate-spin" />
            <IconUsers v-else :size="16" />
            {{ joining ? 'Uniéndote...' : 'Unirme a la clase' }}
          </button>
        </div>

      </template>

    </div>
  </div>
</template>
