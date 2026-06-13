<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { RouterLink } from 'vue-router'
import {
  IconWaveSine, IconMusic, IconPlayerPlay, IconArrowRight,
  IconCircleCheck, IconSparkles, IconChevronLeft, IconChevronRight,
  IconBrandInstagram, IconBrandYoutube, IconUser,
} from '@tabler/icons-vue'
import CourseCard from '@/components/ui/CourseCard.vue'
import { useCoursesStore } from '@/stores/courses'
import { homeContent as c } from '@/content/home'
import { supabase } from '@/lib/supabase'

const store = useCoursesStore()

type Instructor = {
  id: string; full_name: string; bio: string | null; specialty: string | null
  photo_url: string | null; instagram_url: string | null; youtube_url: string | null
}
const instructors = ref<Instructor[]>([])

onMounted(async () => {
  store.fetchCourses()
  if (supabase) {
    const { data } = await supabase
      .from('instructors')
      .select('id, full_name, bio, specialty, photo_url, instagram_url, youtube_url')
      .eq('is_active', true)
      .order('display_order')
    instructors.value = (data ?? []) as Instructor[]
  }
})

// Carrusel
const slides = [
  '/assets/img-eres-voz.webp',
  // Agrega más imágenes aquí cuando estén disponibles
]
const activeSlide = ref(0)
let autoplay: ReturnType<typeof setInterval>

function next() { activeSlide.value = (activeSlide.value + 1) % slides.length }
function prev() { activeSlide.value = (activeSlide.value - 1 + slides.length) % slides.length }

onMounted(() => {
  if (slides.length > 1) autoplay = setInterval(next, 4000)
})
onUnmounted(() => clearInterval(autoplay))
</script>

<template>

  <!-- ── HERO CARRUSEL ─────────────────────────────────────────────────── -->
  <section class="relative overflow-hidden">

    <!-- Slides -->
    <transition-group name="slide" tag="div" class="relative w-full">
      <div v-for="(src, i) in slides" :key="src"
           v-show="i === activeSlide"
           class="w-full">
        <img :src="src" :alt="`Slide ${i + 1}`"
             class="w-full h-auto block" />
      </div>
    </transition-group>

    <!-- Controles (solo si hay más de 1 slide) -->
    <template v-if="slides.length > 1">
      <button @click="prev"
              class="absolute left-4 top-1/2 -translate-y-1/2 z-20
                     w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm border border-gray-200/60
                     flex items-center justify-center hover:bg-white hover:border-brand-mint/40
                     transition-all shadow-sm">
        <IconChevronLeft :size="18" class="text-gray-700" />
      </button>
      <button @click="next"
              class="absolute right-4 top-1/2 -translate-y-1/2 z-20
                     w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm border border-gray-200/60
                     flex items-center justify-center hover:bg-white hover:border-brand-mint/40
                     transition-all shadow-sm">
        <IconChevronRight :size="18" class="text-gray-700" />
      </button>

      <!-- Dots -->
      <div class="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex gap-2">
        <button v-for="(_, i) in slides" :key="i"
                @click="activeSlide = i"
                :class="['w-2 h-2 rounded-full transition-all duration-300',
                         i === activeSlide ? 'bg-brand-teal w-5' : 'bg-gray-300 hover:bg-brand-mint']" />
      </div>
    </template>
  </section>

  <!-- ── EN ERES ────────────────────────────────────────────────────────── -->
  <section class="py-24 px-6 bg-white">
    <div class="max-w-6xl mx-auto flex flex-col lg:flex-row items-center gap-16">

      <div class="w-full lg:max-w-[460px] flex-shrink-0">
        <div class="aspect-square rounded-3xl overflow-hidden relative
                    bg-gradient-to-br from-emerald-50 via-teal-50/80 to-brand-mint/10">
          <div class="absolute inset-0 flex items-center justify-center">
            <div class="w-64 h-64 rounded-full bg-brand-mint/25 blur-3xl" />
          </div>
          <div class="absolute inset-0 flex items-end justify-center pb-10 gap-1 opacity-30">
            <div v-for="(h, i) in Array.from({length: 20}, (_, j) => 20 + Math.abs(Math.sin(j*0.7))*120)" :key="i"
                 class="w-2 rounded-t-sm bg-brand-teal" :style="{ height: h + 'px' }" />
          </div>
          <div class="absolute inset-0 flex items-center justify-center">
            <span class="font-display text-[7rem] font-light text-brand-teal/20 select-none leading-none">♪</span>
          </div>
          <div class="absolute bottom-6 left-6 right-6">
            <div class="glass-panel rounded-2xl px-5 py-3 flex items-center gap-3">
              <div class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal flex items-center justify-center flex-shrink-0">
                <IconWaveSine :size="14" class="text-white" />
              </div>
              <div>
                <div class="text-xs font-semibold text-gray-900">{{ c.about.visualTagTitle }}</div>
                <div class="text-[11px] text-gray-400">{{ c.about.visualTagSub }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="flex-1">
        <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase text-brand-teal mb-5">
          <span class="w-6 h-px bg-brand-teal" />
          {{ c.about.eyebrow }}
        </div>
        <h2 class="font-display font-light text-[clamp(2.2rem,4vw,3rem)] text-gray-900 mb-6 leading-tight">
          {{ c.about.title }} <em class="text-brand-teal">{{ c.about.titleHighlight }}</em>
        </h2>
        <p class="text-[15px] text-gray-600 leading-relaxed mb-5">{{ c.about.paragraph1 }}</p>
        <p class="text-[15px] text-gray-500 leading-relaxed mb-8">{{ c.about.paragraph2 }}</p>
        <RouterLink to="/cursos">
          <button class="btn-primary">
            {{ c.about.cta }}
            <IconArrowRight :size="16" />
          </button>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- ── FEATURES ──────────────────────────────────────────────────────── -->
  <section class="bg-gray-50 py-20 px-6">
    <div class="max-w-6xl mx-auto">
      <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase text-brand-mint justify-center mb-3">
        <IconSparkles :size="14" />
        {{ c.features.eyebrow }}
      </div>
      <h2 class="font-display font-light text-[clamp(2rem,4vw,2.8rem)] text-center text-gray-900 mb-14 leading-snug">
        {{ c.features.title }}<br><em class="text-brand-teal">{{ c.features.titleHighlight }}</em>
      </h2>

      <div class="grid md:grid-cols-3 gap-5">
        <div v-for="f in c.features.items" :key="f.title"
             :class="['card p-7 flex flex-col gap-4', f.highlight ? 'bg-gradient-to-br from-emerald-50 to-teal-50/60 border-brand-mint/40' : '']">
          <div :class="['w-11 h-11 rounded-xl flex items-center justify-center', f.highlight ? 'bg-white shadow-sm' : 'bg-gray-50']">
            <component :is="f.icon" :size="22" :class="f.highlight ? 'text-brand-teal' : 'text-gray-400'" />
          </div>
          <div>
            <h3 class="font-display text-lg font-medium text-gray-900 mb-2">{{ f.title }}</h3>
            <p class="text-sm text-gray-500 leading-relaxed font-light">{{ f.desc }}</p>
          </div>
          <div v-if="f.tag"
               class="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-brand-teal bg-white px-3 py-1 rounded-full border border-brand-mint/30 self-start mt-auto">
            <IconSparkles :size="11" />{{ f.tag }}
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ── TÉCNICAS Y ENFOQUES ───────────────────────────────────────────── -->
  <section id="tecnicas" class="py-20 px-6 bg-white">
    <div class="max-w-6xl mx-auto">
      <div class="text-center mb-12">
        <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase text-brand-mint justify-center mb-3">
          <IconMusic :size="14" />
          {{ c.techniques.eyebrow }}
        </div>
        <h2 class="font-display font-light text-[clamp(2rem,4vw,2.8rem)] text-gray-900 leading-snug">
          {{ c.techniques.title }} <em class="text-brand-teal">{{ c.techniques.titleHighlight }}</em>
        </h2>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <div v-for="(t, i) in c.techniques.items" :key="i"
             class="glass-panel rounded-2xl p-5 flex flex-col gap-3 hover:border-brand-mint/50 hover:shadow-md transition-all duration-200 group">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                      bg-gradient-to-br from-brand-mint/15 to-brand-teal/15
                      group-hover:from-brand-mint/30 group-hover:to-brand-teal/25 transition-all">
            <component :is="t.icon" :size="19" class="text-brand-teal" />
          </div>
          <p class="text-sm font-medium text-gray-800 leading-snug">{{ t.title }}</p>
          <span class="text-[10px] text-gray-300 font-mono">{{ String(i + 1).padStart(2, '0') }}</span>
        </div>
      </div>
    </div>
  </section>

  <!-- ── INSTRUCTORAS ─────────────────────────────────────────────────── -->
  <section id="instructoras" class="py-24 px-6 bg-white" v-if="instructors.length > 0">
    <div class="max-w-6xl mx-auto">

      <!-- Heading -->
      <div class="text-center mb-16">
        <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                    text-brand-mint justify-center mb-3">
          <IconUser :size="14" />
          Nuestras instructoras
        </div>
        <h2 class="font-display font-light text-[clamp(2rem,4vw,2.8rem)] text-gray-900 leading-snug">
          Aprende con las <em class="text-brand-teal">mejores</em>
        </h2>
        <p class="text-gray-400 text-sm mt-3 max-w-md mx-auto leading-relaxed">
          Cada instructora trae años de experiencia, técnica y pasión por enseñar.
        </p>
      </div>

      <!-- Cards grid -->
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
        <div v-for="inst in instructors" :key="inst.id"
             class="flex flex-col items-center text-center group">

          <!-- Photo ring -->
          <div class="relative mb-5">
            <div class="w-36 h-36 rounded-full overflow-hidden bg-gradient-to-br
                        from-emerald-50 to-teal-100 ring-4 ring-white
                        shadow-lg group-hover:shadow-xl transition-shadow duration-300">
              <img v-if="inst.photo_url" :src="inst.photo_url"
                   class="w-full h-full object-cover" />
              <div v-else class="w-full h-full flex items-center justify-center">
                <IconUser :size="48" class="text-brand-teal/40" />
              </div>
            </div>
            <!-- Decorative ring -->
            <div class="absolute inset-0 rounded-full ring-2 ring-brand-mint/20
                        group-hover:ring-brand-mint/50 transition-all duration-300 -m-1"></div>
          </div>

          <!-- Info -->
          <h3 class="font-display text-xl font-semibold text-gray-900 mb-1">
            {{ inst.full_name }}
          </h3>
          <span v-if="inst.specialty"
                class="text-xs font-semibold uppercase tracking-[2px] text-brand-mint mb-3">
            {{ inst.specialty }}
          </span>
          <p v-if="inst.bio"
             class="text-sm text-gray-500 leading-relaxed mb-5 max-w-xs line-clamp-3">
            {{ inst.bio }}
          </p>

          <!-- Social links -->
          <div class="flex items-center gap-3">
            <a v-if="inst.instagram_url" :href="inst.instagram_url" target="_blank"
               class="flex items-center gap-1.5 text-xs font-medium text-gray-400
                      hover:text-pink-500 transition-colors border border-gray-200
                      hover:border-pink-200 rounded-full px-3 py-1.5">
              <IconBrandInstagram :size="14" />
              Instagram
            </a>
            <a v-if="inst.youtube_url" :href="inst.youtube_url" target="_blank"
               class="flex items-center gap-1.5 text-xs font-medium text-gray-400
                      hover:text-red-500 transition-colors border border-gray-200
                      hover:border-red-200 rounded-full px-3 py-1.5">
              <IconBrandYoutube :size="14" />
              YouTube
            </a>
          </div>
        </div>
      </div>

    </div>
  </section>

  <!-- ── CURSOS ────────────────────────────────────────────────────────── -->
  <section class="py-20 px-6 bg-gray-50">
    <div class="max-w-6xl mx-auto">
      <div class="flex items-end justify-between mb-12">
        <div>
          <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase text-brand-mint mb-2">
            <IconMusic :size="14" />
            {{ c.courses.eyebrow }}
          </div>
          <h2 class="font-display font-light text-[clamp(1.8rem,3.5vw,2.5rem)] text-gray-900 leading-snug">
            {{ c.courses.title }}<br><em class="text-brand-teal">{{ c.courses.titleHighlight }}</em>
          </h2>
        </div>
        <RouterLink to="/cursos" class="hidden md:flex items-center gap-1.5 text-sm text-gray-400 hover:text-brand-teal transition-colors">
          {{ c.courses.viewAll }} <IconArrowRight :size="16" />
        </RouterLink>
      </div>

      <div v-if="store.loading" class="flex justify-center py-16">
        <div class="w-8 h-8 rounded-full border-2 border-brand-mint border-t-transparent animate-spin" />
      </div>
      <div v-else class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <CourseCard v-for="course in store.courses.slice(0, 6)" :key="course.id" :course="course" />
      </div>
    </div>
  </section>

  <!-- ── BANNER CTA ─────────────────────────────────────────────────────── -->
  <section class="py-24 px-6 bg-gradient-to-br from-brand-teal via-emerald-700 to-teal-800">
    <div class="max-w-2xl mx-auto text-center">
      <h2 class="font-display font-light text-[clamp(1.8rem,4vw,2.8rem)] text-white mb-4 leading-snug">
        {{ c.banner.titleLine1 }}<br>
        <em>{{ c.banner.titleLine2 }}</em>
      </h2>
      <p class="text-emerald-100/70 text-sm mb-10 font-light max-w-sm mx-auto leading-relaxed">
        {{ c.banner.subtitle }}
      </p>
      <RouterLink to="/cursos">
        <button class="bg-white text-brand-teal font-semibold px-8 py-3.5 rounded-full
                       hover:bg-brand-mint hover:text-gray-900 transition-all duration-200
                       inline-flex items-center gap-2 shadow-lg">
          <IconCircleCheck :size="18" />
          {{ c.banner.cta }}
        </button>
      </RouterLink>
    </div>
  </section>

</template>

<style scoped>
.slide-enter-active,
.slide-leave-active {
  transition: opacity 0.7s ease;
}
.slide-enter-from,
.slide-leave-to {
  opacity: 0;
}
</style>
