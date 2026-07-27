<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { IconBooks, IconMusic } from '@tabler/icons-vue'
import CourseCard from '@/components/ui/CourseCard.vue'
import { useCoursesStore } from '@/stores/courses'

const store = useCoursesStore()
onMounted(() => store.fetchCourses())

const courseSkeletonCount = computed(() => {
  const count = store.courses.length
  if (count === 0) return 0
  return (3 - (count % 3)) % 3
})
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-16 px-6">
    <div class="max-w-6xl mx-auto">
      <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                  text-brand-mint mb-3">
        <IconBooks :size="14" />
        Catálogo
      </div>
      <h1 class="font-display font-light text-4xl text-gray-900 mb-12">
        Todos los <em class="text-brand-teal">cursos</em>
      </h1>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <CourseCard v-for="course in store.courses" :key="course.id" :course="course" />

        <!-- Skeleton placeholders to complete the row while more courses are on the way -->
        <div v-for="n in courseSkeletonCount" :key="`skeleton-${n}`"
             class="p-6 flex flex-col gap-4 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/60">
          <div class="h-36 rounded-xl bg-gray-100 flex items-center justify-center">
            <IconMusic :size="28" class="text-gray-300" />
          </div>
          <div>
            <span class="text-xs font-semibold uppercase tracking-wider text-gray-400 bg-gray-100 px-2.5 py-0.5 rounded-full">
              Próximamente
            </span>
          </div>
          <div>
            <h3 class="font-display text-lg font-medium text-gray-400 mb-1">Nuevo curso en camino</h3>
            <p class="text-sm text-gray-400 leading-relaxed">Estamos preparando más contenido para ti.</p>
          </div>
          <div class="mt-auto inline-flex items-center justify-center gap-2 text-sm font-medium
                      text-gray-300 border border-dashed border-gray-200 rounded-full px-6 py-3">
            Muy pronto
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
