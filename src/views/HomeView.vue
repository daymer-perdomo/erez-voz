<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import {
  IconWaveSine, IconMusic, IconPlayerPlay, IconArrowRight,
  IconCircleCheck, IconSparkles,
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
    const { data } = await (supabase as any)
      .from('instructors')
      .select('id, full_name, bio, specialty, photo_url, instagram_url, youtube_url')
      .eq('is_active', true)
      .order('display_order')
    instructors.value = (data ?? []) as unknown as Instructor[]
  }
})

const courseSkeletonCount = computed(() => {
  const count = store.courses.slice(0, 6).length
  if (count === 0) return 0
  return (3 - (count % 3)) % 3
})
</script>

<template>

  <!-- ── HERO ──────────────────────────────────────────────────────────── -->
  <section class="hero-section relative overflow-hidden min-h-screen flex items-center">

    <!-- Background layer -->
    <div class="absolute inset-0 bg-[#080c0b]">
      <!-- Orb 1 — mint -->
      <div class="hero-orb-1 absolute w-[700px] h-[700px] rounded-full
                  bg-brand-mint/[0.13] blur-[140px] -top-40 -left-40 pointer-events-none" />
      <!-- Orb 2 — teal -->
      <div class="hero-orb-2 absolute w-[600px] h-[600px] rounded-full
                  bg-brand-teal/[0.18] blur-[120px] bottom-0 right-0 pointer-events-none" />
      <!-- Orb 3 — accent -->
      <div class="hero-orb-3 absolute w-[400px] h-[400px] rounded-full
                  bg-emerald-400/[0.07] blur-[90px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2
                  pointer-events-none" />
      <!-- Subtle dot grid -->
      <div class="hero-grid absolute inset-0 pointer-events-none" />
    </div>

    <!-- Flowing sine waves -->
    <div class="absolute inset-x-0 bottom-[28%] h-[180px] pointer-events-none overflow-hidden"
         aria-hidden="true">
      <svg class="wave-a absolute w-[200%] h-full top-0 left-0"
           viewBox="0 0 2880 180" preserveAspectRatio="none" fill="none"
           xmlns="http://www.w3.org/2000/svg">
        <path d="M0,90 C180,30 360,150 540,90 C720,30 900,150 1080,90
                 C1260,30 1440,150 1620,90 C1800,30 1980,150 2160,90
                 C2340,30 2520,150 2700,90 C2880,30 2880,90 2880,90"
              stroke="#9AE4D3" stroke-width="1" opacity="0.18"/>
      </svg>
      <svg class="wave-b absolute w-[200%] h-full top-[18px] left-0"
           viewBox="0 0 2880 180" preserveAspectRatio="none" fill="none"
           xmlns="http://www.w3.org/2000/svg">
        <path d="M0,90 C180,30 360,150 540,90 C720,30 900,150 1080,90
                 C1260,30 1440,150 1620,90 C1800,30 1980,150 2160,90
                 C2340,30 2520,150 2700,90 C2880,30 2880,90 2880,90"
              stroke="#5A7B74" stroke-width="0.7" opacity="0.25"/>
      </svg>
    </div>

    <!-- Content -->
    <div class="relative z-10 max-w-6xl mx-auto px-6 w-full py-36">

      <!-- Eyebrow -->
      <div class="hero-eyebrow flex items-center gap-3 mb-8">
        <span class="w-8 h-px bg-brand-mint/60" />
        <span class="text-[11px] font-medium tracking-[3px] uppercase text-brand-mint/80">
          {{ c.hero.eyebrow }}
        </span>
      </div>

      <!-- Headline -->
      <h1 class="font-display font-light leading-[0.92] mb-8 select-none">
        <span class="hero-line-1 block text-white"
              style="font-size: clamp(5rem, 13vw, 10rem)">
          {{ c.hero.titleLine1 }}
        </span>
        <span class="hero-line-2 block text-brand-mint"
              style="font-size: clamp(5rem, 13vw, 10rem)">
          {{ c.hero.titleLine2 }}
        </span>
      </h1>

      <!-- Subtitle -->
      <p class="hero-sub text-white/50 text-[15px] leading-relaxed max-w-md mb-12 font-light">
        La primera plataforma latinoamericana que conecta tu voz con la tecnología —
        analiza, entiende y transforma tu sonido.
      </p>

      <!-- CTAs -->
      <div class="hero-ctas flex flex-wrap items-center gap-4">
        <RouterLink to="/cursos">
          <button class="group flex items-center gap-2.5 bg-brand-mint text-gray-900
                         px-7 py-3.5 rounded-full font-semibold text-sm
                         hover:bg-white transition-all duration-200 hover:gap-3.5">
            {{ c.hero.ctaPrimary }}
            <IconArrowRight :size="15" class="transition-transform group-hover:translate-x-0.5" />
          </button>
        </RouterLink>

        <button class="flex items-center gap-3 text-white/60 hover:text-white/90
                       text-sm transition-colors duration-200">
          <span class="w-11 h-11 rounded-full border border-white/15 bg-white/5
                       flex items-center justify-center backdrop-blur-sm
                       hover:bg-white/10 hover:border-white/30 transition-all">
            <IconPlayerPlay :size="15" class="ml-0.5 text-brand-mint" />
          </span>
          {{ c.hero.ctaSecondary }}
        </button>
      </div>

      <!-- Stats row -->
      <div class="hero-stats flex flex-wrap gap-8 mt-16 pt-10 border-t border-white/[0.07]">
        <div class="flex flex-col gap-1">
          <span class="font-display text-3xl font-light text-white">100%</span>
          <span class="text-[11px] text-white/35 tracking-wide uppercase">Online</span>
        </div>
        <div class="w-px bg-white/[0.07] self-stretch" />
        <div class="flex flex-col gap-1">
          <span class="font-display text-3xl font-light text-white">Tiempo real</span>
          <span class="text-[11px] text-white/35 tracking-wide uppercase">Análisis vocal</span>
        </div>
        <div class="w-px bg-white/[0.07] self-stretch" />
        <div class="flex flex-col gap-1">
          <span class="font-display text-3xl font-light text-white">LATAM</span>
          <span class="text-[11px] text-white/35 tracking-wide uppercase">Primera plataforma</span>
        </div>
      </div>
    </div>

    <!-- Scroll indicator -->
    <div class="scroll-cue absolute bottom-10 left-1/2 -translate-x-1/2 z-10
                flex flex-col items-center gap-2">
      <span class="text-white/25 text-[9px] tracking-[3px] uppercase">scroll</span>
      <div class="w-px h-10 bg-gradient-to-b from-brand-mint/50 to-transparent" />
    </div>
  </section>

  <!-- ── EN ERES ────────────────────────────────────────────────────────── -->
  <section class="py-24 px-6 bg-gray-50">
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
  <section id="tecnicas" class="relative py-24 px-6 overflow-hidden bg-gradient-to-b from-emerald-50/60 via-white to-white">
    <!-- decorative blurred blobs -->
    <div class="absolute w-[360px] h-[360px] rounded-full bg-brand-mint/20 blur-[110px]
                -top-24 -left-20 pointer-events-none" aria-hidden="true" />
    <div class="absolute w-[300px] h-[300px] rounded-full bg-brand-teal/15 blur-[100px]
                bottom-0 -right-16 pointer-events-none" aria-hidden="true" />

    <div class="relative max-w-6xl mx-auto">
      <div class="text-center mb-16">
        <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase text-brand-mint justify-center mb-3">
          <IconMusic :size="14" />
          {{ c.techniques.eyebrow }}
        </div>
        <h2 class="font-display font-light text-[clamp(2rem,4vw,2.8rem)] text-gray-900 leading-snug">
          {{ c.techniques.title }} <em class="text-brand-teal">{{ c.techniques.titleHighlight }}</em>
        </h2>
        <p class="text-gray-400 text-sm mt-3 max-w-lg mx-auto leading-relaxed">
          {{ c.techniques.intro }}
        </p>
      </div>

      <div class="flex flex-col gap-14">
        <div v-for="(group, gi) in c.techniques.groups" :key="group.name">

          <!-- Group header -->
          <div class="flex items-center gap-4 mb-6">
            <span class="font-display text-3xl font-light text-brand-teal select-none flex-shrink-0">
              {{ String(gi + 1).padStart(2, '0') }}
            </span>
            <div class="min-w-0">
              <h3 class="font-display text-xl font-medium text-gray-900">{{ group.name }}</h3>
              <p class="text-sm text-gray-500 mt-0.5">{{ group.desc }}</p>
            </div>
            <span class="hidden sm:block flex-1 h-px bg-brand-mint/20" aria-hidden="true" />
          </div>

          <!-- Items grid -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div v-for="t in group.items" :key="t.n"
                 class="relative overflow-hidden rounded-2xl border border-brand-mint/15
                        bg-gradient-to-br from-white to-emerald-50/50 p-5
                        shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-brand-mint/50
                        transition-all duration-200 group">
              <!-- Top accent, grows in on hover -->
              <span class="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-brand-mint to-brand-teal
                           scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300"
                    aria-hidden="true" />

              <div class="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 mb-4
                          bg-gradient-to-br from-brand-mint to-brand-teal
                          shadow-sm group-hover:shadow-md transition-shadow duration-200">
                <component :is="t.icon" :size="20" class="text-white" />
              </div>
              <p class="text-sm font-medium text-gray-800 leading-snug">{{ t.title }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ── INSTRUCTORAS ─────────────────────────────────────────────────── -->
  <section id="instructoras" class="relative py-32 px-6 overflow-hidden bg-gradient-to-b
             from-white via-brand-salmon-soft/25 to-gray-50" v-if="instructors.length > 0">

    <!-- decorative blurred blobs -->
    <div class="absolute w-[380px] h-[380px] rounded-full bg-brand-salmon/25 blur-[100px]
                -top-24 -right-24 pointer-events-none" aria-hidden="true"></div>
    <div class="absolute w-[320px] h-[320px] rounded-full bg-brand-wine/15 blur-[100px]
                bottom-0 -left-16 pointer-events-none" aria-hidden="true"></div>

    <div class="relative max-w-6xl mx-auto">

      <!-- Heading -->
      <div class="text-center mb-16">
        <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                    text-brand-coffee justify-center mb-3">
          <IconUser :size="14" />
          Nuestras instructoras
        </div>
        <h2 class="font-display font-light text-[clamp(2rem,4vw,2.8rem)] text-gray-900 leading-snug">
          Aprende con las <em class="text-brand-wine">mejores</em>
        </h2>
        <p class="text-gray-400 text-sm mt-3 max-w-md mx-auto leading-relaxed">
          Cada instructora trae años de experiencia, técnica y pasión por enseñar.
        </p>
      </div>

      <!-- Cards grid -->
      <div class="grid gap-8"
           :class="instructors.length === 1
             ? 'grid-cols-1 max-w-lg mx-auto'
             : instructors.length === 2
               ? 'sm:grid-cols-2 max-w-2xl mx-auto'
               : 'sm:grid-cols-2 lg:grid-cols-3'">
        <div v-for="inst in instructors" :key="inst.id"
             class="flex flex-col items-center text-center group">

          <!-- Photo ring -->
          <div class="relative mb-5">
            <div class="absolute inset-0 m-auto w-40 h-40 rounded-full bg-brand-salmon/35
                        blur-xl group-hover:bg-brand-wine/25 transition-colors duration-300"
                 aria-hidden="true"></div>
            <div class="relative w-36 h-36 rounded-full overflow-hidden bg-gradient-to-br
                        from-brand-cream to-brand-salmon-soft ring-4 ring-white
                        shadow-lg group-hover:shadow-xl transition-shadow duration-300">
              <img v-if="inst.photo_url" :src="inst.photo_url"
                   class="w-full h-full object-cover" />
              <div v-else class="w-full h-full flex items-center justify-center">
                <IconUser :size="48" class="text-brand-wine/40" />
              </div>
            </div>
            <!-- Decorative ring -->
            <div class="absolute inset-0 rounded-full ring-2 ring-brand-salmon/40
                        group-hover:ring-brand-wine/60 transition-all duration-300 -m-1"></div>
          </div>

          <!-- Info -->
          <h3 class="font-display text-xl font-semibold text-gray-900 mb-1">
            {{ inst.full_name }}
          </h3>
          <span v-if="inst.specialty"
                class="text-xs font-semibold uppercase tracking-[2px] text-brand-wine
                       bg-brand-salmon-soft/50 border border-brand-salmon/40 px-3 py-1 rounded-full mb-3">
            {{ inst.specialty }}
          </span>
          <p v-if="inst.bio"
             class="text-sm text-gray-500 leading-relaxed mb-5 max-w-md">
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
/* ── Orb animations ── */
@keyframes orb-drift-1 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50%       { transform: translate(40px, 30px) scale(1.08); }
}
@keyframes orb-drift-2 {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50%       { transform: translate(-35px, -25px) scale(1.06); }
}
@keyframes orb-drift-3 {
  0%, 100% { transform: translate(-50%, -50%) scale(1); }
  50%       { transform: translate(calc(-50% + 20px), calc(-50% + 15px)) scale(1.1); }
}
.hero-orb-1 { animation: orb-drift-1 12s ease-in-out infinite; }
.hero-orb-2 { animation: orb-drift-2 15s ease-in-out infinite; }
.hero-orb-3 { animation: orb-drift-3 18s ease-in-out infinite; }

/* ── Dot grid ── */
.hero-grid {
  background-image: radial-gradient(circle, rgba(154,228,211,0.12) 1px, transparent 1px);
  background-size: 36px 36px;
  mask-image: radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent 100%);
}

/* ── Flowing waves ── */
@keyframes wave-flow {
  from { transform: translateX(0); }
  to   { transform: translateX(-50%); }
}
.wave-a { animation: wave-flow 20s linear infinite; }
.wave-b { animation: wave-flow 32s linear infinite reverse; }

/* ── Text reveal ── */
@keyframes hero-up {
  from { opacity: 0; transform: translateY(28px); }
  to   { opacity: 1; transform: translateY(0); }
}
.hero-eyebrow { animation: hero-up 0.9s cubic-bezier(0.22,1,0.36,1) both; animation-delay: 0.05s; }
.hero-line-1  { animation: hero-up 0.9s cubic-bezier(0.22,1,0.36,1) both; animation-delay: 0.18s; }
.hero-line-2  { animation: hero-up 0.9s cubic-bezier(0.22,1,0.36,1) both; animation-delay: 0.30s; }
.hero-sub     { animation: hero-up 0.9s cubic-bezier(0.22,1,0.36,1) both; animation-delay: 0.44s; }
.hero-ctas    { animation: hero-up 0.9s cubic-bezier(0.22,1,0.36,1) both; animation-delay: 0.56s; }
.hero-stats   { animation: hero-up 0.9s cubic-bezier(0.22,1,0.36,1) both; animation-delay: 0.68s; }

/* ── Scroll cue ── */
@keyframes scroll-pulse {
  0%, 100% { opacity: 0.3; transform: translateX(-50%) translateY(0); }
  50%       { opacity: 0.7; transform: translateX(-50%) translateY(5px); }
}
.scroll-cue { animation: scroll-pulse 2.2s ease-in-out infinite; }
</style>
