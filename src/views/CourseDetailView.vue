<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { IconArrowLeft, IconCalendarEvent, IconUsers, IconBrandGoogle, IconCalendarOff } from '@tabler/icons-vue'
import { useCoursesStore } from '@/stores/courses'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { supabase } from '@/lib/supabase'
import ScheduleCalendar from '@/components/ui/ScheduleCalendar.vue'
import ShareButton from '@/components/ui/ShareButton.vue'
import type { Database } from '@/types/database'

type Schedule = Database['public']['Tables']['course_schedules']['Row']

const route = useRoute()
const store = useCoursesStore()
const subs  = useSubscriptionsStore()

const course = computed(() => store.getCourse(route.params.id as string))
const isSubscribed = computed(() => subs.isSubscribed(route.params.id as string))

const shareUrl = computed(() =>
  `https://kgvzgrpldkhtxfjtucii.supabase.co/functions/v1/share-preview?type=course&id=${route.params.id}`,
)
const shareCardData = computed(() => course.value ? {
  kind: 'course' as const,
  title: course.value.title,
  subtitle: `$${course.value.price} ${course.value.currency} / mes`,
  coverUrl: course.value.cover_url,
} : undefined)

const schedules        = ref<Schedule[]>([])
const schedulesLoading = ref(true)
const hasSchedule      = computed(() => schedules.value.length > 0)

async function loadSchedules(courseId: string) {
  if (!supabase) { schedulesLoading.value = false; return }
  schedulesLoading.value = true
  const { data } = await supabase
    .from('course_schedules')
    .select('*')
    .eq('course_id', courseId)
    .order('class_date')
  schedules.value        = data ?? []
  schedulesLoading.value = false
}

watch(() => route.params.id, (id) => { if (id) loadSchedules(id as string) }, { immediate: true })

// Support landing here directly (bookmarked/shared link, page refresh),
// not only via navigation from a page that already populated the store.
onMounted(() => {
  if (store.courses.length === 0) store.fetchCourses()
})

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

        <div class="flex justify-end mb-6 -mt-2">
          <ShareButton :url="shareUrl" :title="course.title"
            :text="`Mira este curso en eres·voz: ${course.title}`"
            :card-data="shareCardData" accent="cool" />
        </div>

        <p class="text-gray-500 leading-relaxed mb-8 font-light">{{ course.description }}</p>

        <div class="flex flex-wrap gap-5 text-sm text-gray-500 border-t border-gray-50 pt-6 mb-8">
          <span class="flex items-center gap-1.5"><IconCalendarEvent :size="16" class="text-brand-mint" /> 1 sesión/semana</span>
          <span class="flex items-center gap-1.5"><IconBrandGoogle  :size="16" class="text-brand-mint" /> Google Meet</span>
          <span class="flex items-center gap-1.5"><IconUsers        :size="16" class="text-brand-mint" /> Grupos pequeños</span>
        </div>

        <ScheduleCalendar v-if="!isSubscribed && hasSchedule" :schedules="schedules" class="mb-8" />

        <div v-if="isSubscribed" class="bg-emerald-50 border border-brand-mint/30 rounded-xl
                                         p-4 text-sm text-brand-teal font-medium text-center">
          Ya estás suscrita a este curso — <RouterLink to="/aula" class="underline">ir a mi Aula</RouterLink>
        </div>
        <div v-else-if="!schedulesLoading && !hasSchedule"
             class="border border-dashed border-amber-300 rounded-xl p-5 bg-amber-50/50
                    text-center flex flex-col items-center gap-2">
          <IconCalendarOff :size="22" class="text-amber-500" />
          <p class="text-sm font-medium text-amber-700">Aún no hay horario de clases asignado para este curso.</p>
          <p class="text-xs text-amber-600/80">No está disponible para inscripción todavía. Vuelve pronto.</p>
        </div>
        <RouterLink v-else-if="!schedulesLoading" :to="`/checkout/${course.id}`">
          <button class="btn-primary w-full justify-center">Suscribirme — ${{ course.price }} USD/mes</button>
        </RouterLink>
      </div>

      <div v-else class="text-center text-gray-400 py-20">Curso no encontrado.</div>
    </div>
  </div>
</template>
