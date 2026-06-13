<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { IconArrowLeft, IconCalendarEvent, IconUsers, IconBrandGoogle } from '@tabler/icons-vue'
import { useCoursesStore } from '@/stores/courses'
import { useSubscriptionsStore } from '@/stores/subscriptions'

const route = useRoute()
const store = useCoursesStore()
const subs  = useSubscriptionsStore()

const course = computed(() => store.getCourse(route.params.id as string))
const isSubscribed = computed(() => subs.isSubscribed(route.params.id as string))

const levelLabel: Record<string, string> = {
  beginner: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado',
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-12 px-6">
    <div class="max-w-3xl mx-auto">
      <RouterLink to="/cursos" class="inline-flex items-center gap-1.5 text-sm text-gray-400
                                      hover:text-brand-teal transition-colors mb-8">
        <IconArrowLeft :size="16" /> Volver a cursos
      </RouterLink>

      <div v-if="course" class="card p-8">
        <div class="flex items-start justify-between gap-4 mb-6">
          <div>
            <span class="text-xs font-semibold uppercase tracking-wider text-brand-teal
                         bg-emerald-50 px-2.5 py-0.5 rounded-full">
              {{ levelLabel[course.level] }}
            </span>
            <h1 class="font-display font-light text-3xl text-gray-900 mt-3">{{ course.title }}</h1>
          </div>
          <div class="text-right flex-shrink-0">
            <div class="font-display text-3xl font-light text-gray-900">${{ course.price }}</div>
            <div class="text-xs text-gray-400">{{ course.currency }} / mes</div>
          </div>
        </div>

        <p class="text-gray-500 leading-relaxed mb-8 font-light">{{ course.description }}</p>

        <div class="flex flex-wrap gap-5 text-sm text-gray-500 border-t border-gray-50 pt-6 mb-8">
          <span class="flex items-center gap-1.5"><IconCalendarEvent :size="16" class="text-brand-mint" /> 1 sesión/semana</span>
          <span class="flex items-center gap-1.5"><IconBrandGoogle  :size="16" class="text-brand-mint" /> Google Meet</span>
          <span class="flex items-center gap-1.5"><IconUsers        :size="16" class="text-brand-mint" /> Grupos pequeños</span>
        </div>

        <div v-if="isSubscribed" class="bg-emerald-50 border border-brand-mint/30 rounded-xl
                                         p-4 text-sm text-brand-teal font-medium text-center">
          Ya estás suscrita a este curso — <RouterLink to="/aula" class="underline">ir a mi Aula</RouterLink>
        </div>
        <RouterLink v-else :to="`/checkout/${course.id}`">
          <button class="btn-primary w-full justify-center">Suscribirme — ${{ course.price }} USD/mes</button>
        </RouterLink>
      </div>

      <div v-else class="text-center text-gray-400 py-20">Curso no encontrado.</div>
    </div>
  </div>
</template>
