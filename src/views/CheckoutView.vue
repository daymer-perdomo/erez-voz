<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { IconArrowLeft, IconLock, IconFlask, IconCheck, IconLoader2 } from '@tabler/icons-vue'
import { useCoursesStore } from '@/stores/courses'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useAuthStore } from '@/stores/auth'

const route  = useRoute()
const router = useRouter()
const store  = useCoursesStore()
const subs   = useSubscriptionsStore()
const auth   = useAuthStore()

const course    = computed(() => store.getCourse(route.params.id as string))
const simulating = ref(false)
const done       = ref(false)

async function simulatePay() {
  if (!auth.user || !course.value) return
  simulating.value = true

  // Create subscription directly as active (test mode)
  await subs.createSubscription(auth.user.id, course.value.id, 'TEST-' + Date.now())

  simulating.value = false
  done.value       = true

  const returnTo = route.query.returnTo as string | undefined
  setTimeout(() => router.push(returnTo ?? '/aula'), 1800)
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-12 px-6">
    <div class="max-w-md mx-auto">
      <RouterLink to="/cursos" class="inline-flex items-center gap-1.5 text-sm text-gray-400
                                      hover:text-brand-teal transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver
      </RouterLink>

      <div v-if="course" class="card p-8">
        <div class="flex items-center gap-1.5 text-xs font-medium tracking-[2px] uppercase
                    text-brand-mint mb-5">
          <IconLock :size="13" /> Pago seguro
        </div>
        <h1 class="font-display font-light text-2xl text-gray-900 mb-1">Confirmar suscripción</h1>
        <p class="text-sm text-gray-400 mb-7">Acceso inmediato al curso al completar el pago.</p>

        <div class="bg-gray-50 rounded-xl p-4 mb-7 flex justify-between items-center">
          <div>
            <div class="text-sm font-medium text-gray-800">{{ course.title }}</div>
            <div class="text-xs text-gray-400 mt-0.5">Suscripción mensual</div>
          </div>
          <div class="font-display text-2xl font-light text-gray-900">${{ course.price }}</div>
        </div>

        <!-- PayPal button placeholder -->
        <div class="bg-[#ffc439] hover:bg-[#f0b830] transition-colors rounded-xl py-4 px-6
                    flex items-center justify-center gap-3 cursor-pointer font-bold text-[#003087]">
          <span class="text-xl">Pay</span><span class="text-xl font-light">Pal</span>
          <span class="text-sm">— Pagar ${{ course.price }} USD</span>
        </div>
        <p class="text-center text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
          <IconLock :size="12" /> Pago procesado de forma segura por PayPal
        </p>

        <!-- Test mode -->
        <div class="mt-6 border border-dashed border-amber-300 rounded-xl p-4 bg-amber-50/50">
          <div class="flex items-center gap-1.5 text-xs font-semibold text-amber-600 mb-3">
            <IconFlask :size="13" /> Modo pruebas
          </div>

          <button v-if="!done" class="w-full flex items-center justify-center gap-2 rounded-xl py-3 px-4
                                     bg-amber-100 hover:bg-amber-200 transition-colors text-sm
                                     font-medium text-amber-700 disabled:opacity-60"
                  :disabled="simulating"
                  @click="simulatePay">
            <IconLoader2 v-if="simulating" :size="15" class="animate-spin" />
            {{ simulating ? 'Procesando...' : 'Simular pago exitoso' }}
          </button>

          <div v-else class="flex items-center justify-center gap-2 text-sm font-medium text-emerald-600">
            <IconCheck :size="16" /> Pago simulado — redirigiendo al aula...
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
