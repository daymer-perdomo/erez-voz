<script setup lang="ts">
import { onMounted } from 'vue'
import { IconBooks } from '@tabler/icons-vue'
import CourseCard from '@/components/ui/CourseCard.vue'
import { useCoursesStore } from '@/stores/courses'

const store = useCoursesStore()
onMounted(() => store.fetchCourses())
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
      </div>
    </div>
  </div>
</template>
