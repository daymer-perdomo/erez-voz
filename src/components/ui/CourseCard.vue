<script setup lang="ts">
import { useRouter } from 'vue-router'
import { IconArrowRight } from '@tabler/icons-vue'
import { useAuthStore } from '@/stores/auth'
import type { Database } from '@/types/database'

type Course = Database['public']['Tables']['courses']['Row']

const props = defineProps<{ course: Course }>()
const router = useRouter()
const auth   = useAuthStore()

const levelLabel: Record<string, string> = {
  beginner:     'Básico',
  intermediate: 'Intermedio',
  advanced:     'Avanzado',
}

function enroll() {
  if (auth.isAuthenticated) {
    router.push(`/checkout/${props.course.id}`)
  } else {
    router.push(`/auth?course=${props.course.id}`)
  }
}
</script>

<template>
  <div class="card p-6 flex flex-col gap-4 hover:border-brand-mint/40 hover:shadow-lg transition-all duration-200 cursor-pointer"
       @click="enroll">
    <!-- Cover -->
    <div class="h-36 rounded-xl overflow-hidden bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center">
      <img v-if="course.cover_url" :src="course.cover_url" :alt="course.title"
           class="w-full h-full object-cover" />
      <span v-else class="font-display text-4xl font-light italic text-brand-teal opacity-60">♪</span>
    </div>

    <div class="flex items-start justify-between gap-2">
      <span class="text-xs font-semibold uppercase tracking-wider text-brand-teal bg-emerald-50 px-2.5 py-0.5 rounded-full">
        {{ levelLabel[course.level] }}
      </span>
      <span class="font-display text-xl font-light text-gray-900">
        ${{ Number(course.price).toLocaleString('es-CO') }}
        <span class="text-sm text-gray-400">{{ course.currency }}</span>
      </span>
    </div>

    <div>
      <h3 class="font-display text-lg font-medium text-gray-900 mb-1">{{ course.title }}</h3>
      <p class="text-sm text-gray-500 leading-relaxed line-clamp-2">{{ course.description }}</p>
    </div>

    <button class="mt-auto btn-primary text-sm justify-between group" @click.stop="enroll">
      Inscribirme
      <IconArrowRight :size="16" class="group-hover:translate-x-1 transition-transform" />
    </button>
  </div>
</template>
