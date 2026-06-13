<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { IconMail, IconLock, IconSparkles, IconUser } from '@tabler/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useCoursesStore } from '@/stores/courses'

const router      = useRouter()
const route       = useRoute()
const auth        = useAuthStore()
const subs        = useSubscriptionsStore()
const courseStore = useCoursesStore()

const mode     = ref<'login' | 'register'>('login')
const email    = ref('')
const password = ref('')
const fullName = ref('')

// Course pre-selected via ?course=:id
const courseId = computed(() => route.query.course as string | undefined)
const preselectedCourse = computed(() =>
  courseId.value ? courseStore.courses.find(c => c.id === courseId.value) ?? null : null
)

const levelLabel: Record<string, string> = {
  beginner: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado',
}

onMounted(async () => {
  // If already logged in and coming from a course, go straight to checkout
  if (auth.isAuthenticated && courseId.value) {
    router.replace(`/checkout/${courseId.value}`)
    return
  }
  await courseStore.fetchCourses()
  // Auto-switch to register if course param present
  if (courseId.value) mode.value = 'register'
})

async function submit() {
  if (mode.value === 'login') {
    const { error } = await auth.signIn(email.value, password.value)
    if (error) return
    if (auth.user) await subs.fetchSubscriptions(auth.user.id)
    router.push(courseId.value ? `/checkout/${courseId.value}` : ((route.query.redirect as string) ?? '/aula'))
  } else {
    const { error } = await auth.signUp(email.value, password.value, fullName.value)
    if (error) return
    if (auth.user) await subs.fetchSubscriptions(auth.user.id)
    router.push(`/checkout/${courseId.value}`)
  }
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-white via-emerald-50/30 to-gray-50
              flex items-center justify-center px-6 py-12">
    <div class="w-full max-w-sm">
      <div class="text-center mb-8">
        <div class="font-display text-3xl font-semibold text-gray-900 mb-1">
          eres<span class="text-brand-mint">·</span>voz
        </div>
        <p class="text-sm text-gray-400">
          {{ mode === 'login' ? 'Ingresa a tu cuenta' : 'Crea tu cuenta para continuar' }}
        </p>
      </div>

      <div class="card p-8">
        <!-- Error -->
        <div v-if="auth.error"
             class="bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl
                    px-4 py-3 mb-5">
          {{ auth.error }}
        </div>

        <form @submit.prevent="submit" class="flex flex-col gap-4">
          <!-- Detalle del curso seleccionado (solo registro con curso) -->
          <div v-if="mode === 'register' && preselectedCourse"
               class="rounded-2xl border border-brand-mint/30 bg-emerald-50/30 overflow-hidden">
            <!-- Imagen -->
            <div class="h-32 bg-gradient-to-br from-emerald-50 to-teal-100 overflow-hidden">
              <img v-if="preselectedCourse.cover_url"
                   :src="preselectedCourse.cover_url"
                   :alt="preselectedCourse.title"
                   class="w-full h-full object-cover" />
              <div v-else class="w-full h-full flex items-center justify-center">
                <span class="font-display text-4xl font-light italic text-brand-teal opacity-50">♪</span>
              </div>
            </div>
            <!-- Info -->
            <div class="px-4 py-3 flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="text-xs font-semibold uppercase tracking-wider text-brand-teal mb-0.5">
                  {{ levelLabel[preselectedCourse.level] ?? preselectedCourse.level }}
                </div>
                <div class="text-sm font-semibold text-gray-900 leading-snug">
                  {{ preselectedCourse.title }}
                </div>
                <div v-if="preselectedCourse.description"
                     class="text-xs text-gray-400 mt-0.5 line-clamp-2">
                  {{ preselectedCourse.description }}
                </div>
              </div>
              <div class="text-right flex-shrink-0">
                <div class="font-display text-xl font-light text-gray-900">
                  ${{ Number(preselectedCourse.price).toLocaleString('es-CO') }}
                </div>
                <div class="text-xs text-gray-400">{{ preselectedCourse.currency }}</div>
              </div>
            </div>
          </div>

          <!-- Full name (solo registro) -->
          <label v-if="mode === 'register'" class="flex flex-col gap-1.5">
            <span class="text-xs font-medium text-gray-600">Nombre completo</span>
            <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                        focus-within:border-brand-mint transition-colors">
              <IconUser :size="16" class="text-gray-300 flex-shrink-0" />
              <input v-model="fullName" type="text" placeholder="Tu nombre" required
                     class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300" />
            </div>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-medium text-gray-600">Correo electrónico</span>
            <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                        focus-within:border-brand-mint transition-colors">
              <IconMail :size="16" class="text-gray-300 flex-shrink-0" />
              <input v-model="email" type="email" placeholder="tu@correo.com" required
                     class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300" />
            </div>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-xs font-medium text-gray-600">Contraseña</span>
            <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                        focus-within:border-brand-mint transition-colors">
              <IconLock :size="16" class="text-gray-300 flex-shrink-0" />
              <input v-model="password" type="password" placeholder="••••••••" required
                     minlength="6"
                     class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300" />
            </div>
          </label>

          <button type="submit" class="btn-primary justify-center mt-2"
                  :disabled="auth.loading || (mode === 'register' && !courseId)">
            <IconSparkles :size="16" />
            {{ auth.loading ? 'Procesando...' : (mode === 'login' ? 'Ingresar' : 'Crear cuenta e ir al pago') }}
          </button>
        </form>

        <div class="border-t border-gray-50 mt-6 pt-5 text-center text-sm text-gray-400">
          {{ mode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?' }}
          <button class="text-brand-teal font-medium ml-1 hover:underline"
                  @click="mode = mode === 'login' ? 'register' : 'login'; auth.error = null">
            {{ mode === 'login' ? 'Regístrate' : 'Ingresar' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
