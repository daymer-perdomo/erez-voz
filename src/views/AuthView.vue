<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { IconMail, IconLock, IconSparkles, IconUser, IconCamera } from '@tabler/icons-vue'
import { useAuthStore } from '@/stores/auth'
import AppLogo from '@/components/ui/AppLogo.vue'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useMaterialPurchasesStore } from '@/stores/materialPurchases'
import { useCoursesStore } from '@/stores/courses'

const router      = useRouter()
const route       = useRoute()
const auth        = useAuthStore()
const subs        = useSubscriptionsStore()
const purchases   = useMaterialPurchasesStore()
const courseStore = useCoursesStore()

const mode           = ref<'login' | 'register'>('login')
const email          = ref('')
const password       = ref('')
const fullName       = ref('')
const avatarFile     = ref<File | null>(null)
const avatarPreview  = ref<string | null>(null)

function onAvatarChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  avatarFile.value    = file
  avatarPreview.value = URL.createObjectURL(file)
}

const courseId = computed(() => route.query.course as string | undefined)
const joinSlug  = computed(() => route.query.join  as string | undefined)
const preselectedCourse = computed(() =>
  courseId.value ? courseStore.courses.find(c => c.id === courseId.value) ?? null : null
)

const levelLabel: Record<string, string> = {
  beginner: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado',
}

onMounted(async () => {
  if (auth.isAuthenticated && courseId.value) {
    router.replace(`/checkout/${courseId.value}`)
    return
  }
  if (auth.isAuthenticated && joinSlug.value) {
    router.replace(`/clase/${joinSlug.value}`)
    return
  }
  if (auth.isAuthenticated) {
    router.replace((route.query.redirect as string) ?? '/aula')
    return
  }
  await courseStore.fetchCourses()
  if (courseId.value || joinSlug.value) mode.value = 'register'
})

async function submit() {
  auth.error = null

  if (mode.value === 'login') {
    const { error } = await auth.signIn(email.value, password.value)
    if (error) return
    if (auth.user) {
      await Promise.all([subs.fetchSubscriptions(auth.user.id), purchases.fetchPurchases(auth.user.id)])
    }
    const dest = courseId.value
      ? `/checkout/${courseId.value}`
      : ((route.query.redirect as string) ?? '/aula')
    router.push(dest)
    return
  }

  // Register
  const { error } = await auth.signUp(email.value, password.value, fullName.value)
  if (error) return

  if (!auth.user) {
    auth.error = 'No se pudo crear la cuenta. Intenta con otro correo.'
    return
  }

  if (avatarFile.value) {
    const { url } = await auth.uploadAvatar(avatarFile.value)
    if (url) await auth.updateProfile({ avatar_url: url })
  }

  await Promise.all([subs.fetchSubscriptions(auth.user.id), purchases.fetchPurchases(auth.user.id)])

  if (joinSlug.value) {
    router.push(`/clase/${joinSlug.value}`)
  } else {
    router.push(courseId.value ? `/checkout/${courseId.value}` : '/cursos')
  }
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-white via-emerald-50/30 to-gray-50
              flex items-center justify-center px-6 py-12">
    <div class="w-full max-w-sm">
      <div class="text-center mb-8">
        <div class="flex justify-center mb-1">
          <AppLogo :height="36" />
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
          <!-- Detalle del curso seleccionado -->
          <div v-if="mode === 'register' && preselectedCourse"
               class="rounded-2xl border border-brand-mint/30 bg-emerald-50/30 overflow-hidden">
            <div class="h-32 bg-gradient-to-br from-emerald-50 to-teal-100 overflow-hidden">
              <img v-if="preselectedCourse.cover_url"
                   :src="preselectedCourse.cover_url"
                   :alt="preselectedCourse.title"
                   class="w-full h-full object-cover" />
              <div v-else class="w-full h-full flex items-center justify-center">
                <span class="font-display text-4xl font-light italic text-brand-teal opacity-50">♪</span>
              </div>
            </div>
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

          <!-- Avatar (solo registro) -->
          <div v-if="mode === 'register'" class="flex flex-col items-center gap-2">
            <label class="cursor-pointer group relative">
              <div class="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br from-emerald-50
                          to-teal-100 border-2 border-dashed border-brand-mint/40 flex items-center
                          justify-center group-hover:border-brand-mint transition-colors">
                <img v-if="avatarPreview" :src="avatarPreview" class="w-full h-full object-cover" />
                <span v-else class="font-display text-3xl font-light text-brand-teal opacity-50">
                  {{ fullName?.[0]?.toUpperCase() || '?' }}
                </span>
              </div>
              <div class="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-brand-mint
                          flex items-center justify-center shadow-sm">
                <IconCamera :size="12" class="text-white" />
              </div>
              <input type="file" accept="image/*" class="hidden" @change="onAvatarChange" />
            </label>
            <span class="text-xs text-gray-400">Foto de perfil (opcional)</span>
          </div>

          <!-- Nombre (solo registro) -->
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

          <button type="submit" class="btn-primary justify-center mt-2" :disabled="auth.loading">
            <IconSparkles :size="16" />
            {{ auth.loading
              ? 'Procesando...'
              : mode === 'login'
                ? 'Ingresar'
                : courseId ? 'Crear cuenta e ir al pago' : 'Crear cuenta'
            }}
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
