<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import {
  IconBooks, IconMusic, IconArrowRight, IconUser,
  IconMessageCircle, IconBrandWhatsapp,
} from '@tabler/icons-vue'
import CourseCard from '@/components/ui/CourseCard.vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import ShareButton from '@/components/ui/ShareButton.vue'
import { useCoursesStore } from '@/stores/courses'
import { useSiteSettingsStore } from '@/stores/siteSettings'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

const store = useCoursesStore()
const siteSettings = useSiteSettingsStore()

type Instructor = {
  id: string; full_name: string; photo_url: string | null
}
const instructors = ref<Instructor[]>([])
const personalizedLoading = ref(true)

type ClaseTier = Database['public']['Tables']['custom_class_tiers']['Row']
const claseTiers = ref<ClaseTier[]>([])

const courseSkeletonCount = computed(() => {
  const count = store.courses.length
  if (count === 0) return 0
  return (3 - (count % 3)) % 3
})

function waLink(text: string) {
  return `https://wa.me/${siteSettings.whatsappNumber}?text=${encodeURIComponent(text)}`
}
const waGeneralLink = computed(() => waLink('Hola Pahola! Quiero contarte lo que busco para armar mi clase personalizada 🎤'))
const waSessionLink = computed(() => waLink('Hola Pahola! Quiero agendar una sesión individual para probar cómo trabajamos juntas.'))
const displayPhone = computed(() =>
  siteSettings.whatsappNumber.replace(/^57/, '').replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3'),
)

const claseSteps = [
  {
    title: 'Cuéntame tu caso',
    body: 'Me escribes por WhatsApp: qué usas de tu voz (cantas, hablas en público, das clases, presentas), qué te incomoda y qué te gustaría lograr.',
    showWhatsapp: true,
  },
  {
    title: 'Valoración y propuesta',
    body: 'Hacemos una valoración vocal personalizada. De ahí sale un plan a tu medida — no un paquete genérico — con número de sesiones, ritmo y precio claro.',
    topics: ['Valoración inicial', 'Construcción vocal', 'Ajuste de rango', 'Proyección vocal', 'Práctica y entrenamiento', 'Bases musicales y armonías'],
  },
  {
    title: 'Agenda tu voz',
    body: 'Definimos horarios que se acomoden a ti. Sesiones virtuales por Zoom; presenciales sujetas a disponibilidad por ciudad.',
  },
]

function tierWaLink(tier: ClaseTier) {
  return waLink(`Hola Pahola! Me interesa ${tier.name} (${tier.sessions_count} sesiones) para mi clase personalizada.`)
}

const claseWaveCanvas = ref<HTMLCanvasElement | null>(null)
let claseWaveRAF = 0
let claseWaveResize: (() => void) | null = null

function drawClaseWave() {
  const canvas = claseWaveCanvas.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return

  const dpr = window.devicePixelRatio || 1
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function size() {
    const w = canvas!.clientWidth, h = canvas!.clientHeight
    canvas!.width = w * dpr
    canvas!.height = h * dpr
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  size()
  claseWaveResize = size
  window.addEventListener('resize', size)

  let t = 0
  function frame() {
    const w = canvas!.clientWidth, h = canvas!.clientHeight
    ctx!.clearRect(0, 0, w, h)
    ctx!.beginPath()
    for (let x = 0; x <= w; x += 2) {
      const y = h / 2
        + Math.sin(x * 0.025 + t) * h * 0.22
        + Math.sin(x * 0.07 + t * 1.7) * h * 0.22 * 0.35
      ctx!.lineTo(x, y)
    }
    ctx!.strokeStyle = '#6D293C'
    ctx!.lineWidth = 1.6
    ctx!.stroke()
    if (!reduceMotion) {
      t += 0.028
      claseWaveRAF = requestAnimationFrame(frame)
    }
  }
  frame()
}

const sonarCanvas = ref<HTMLCanvasElement | null>(null)
let sonarRAF = 0
let sonarResize: (() => void) | null = null

function drawSonar() {
  const canvas = sonarCanvas.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return

  const dpr = window.devicePixelRatio || 1
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function size() {
    const w = canvas!.clientWidth, h = canvas!.clientHeight
    canvas!.width = w * dpr
    canvas!.height = h * dpr
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  size()
  sonarResize = size
  window.addEventListener('resize', size)

  const progress = [0, 0.34, 0.67]

  function frame() {
    const w = canvas!.clientWidth, h = canvas!.clientHeight
    const cx = w / 2, cy = h / 2, maxR = Math.min(w, h) / 2
    ctx!.clearRect(0, 0, w, h)
    for (let i = 0; i < progress.length; i++) {
      const p = progress[i]
      ctx!.beginPath()
      ctx!.arc(cx, cy, maxR * p, 0, Math.PI * 2)
      ctx!.strokeStyle = `rgba(203,162,153,${(1 - p) * 0.6})`
      ctx!.lineWidth = 1.4
      ctx!.stroke()
    }
    if (!reduceMotion) {
      for (let i = 0; i < progress.length; i++) {
        progress[i] += 0.0035
        if (progress[i] > 1) progress[i] = 0
      }
      sonarRAF = requestAnimationFrame(frame)
    }
  }
  frame()
}

onMounted(async () => {
  store.fetchCourses()
  siteSettings.fetchSettings()
  if (supabase) {
    const { data } = await (supabase as any)
      .from('instructors')
      .select('id, full_name, photo_url')
      .eq('is_active', true)
      .order('display_order')
    instructors.value = (data ?? []) as unknown as Instructor[]

    const { data: tiersData } = await supabase
      .from('custom_class_tiers')
      .select('*')
      .eq('is_active', true)
      .order('display_order')
    claseTiers.value = (tiersData ?? []) as ClaseTier[]
  }
  personalizedLoading.value = false
  await nextTick()
  drawClaseWave()
  drawSonar()
})

onUnmounted(() => {
  cancelAnimationFrame(claseWaveRAF)
  if (claseWaveResize) window.removeEventListener('resize', claseWaveResize)
  cancelAnimationFrame(sonarRAF)
  if (sonarResize) window.removeEventListener('resize', sonarResize)
})
</script>

<template>
  <div class="min-h-screen bg-gray-50">

    <!-- ── CATÁLOGO ──────────────────────────────────────────────────────── -->
    <section class="py-16 px-6">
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
    </section>

    <!-- ── CLASE PERSONALIZADA ───────────────────────────────────────────── -->
    <section id="clase-personalizada"
             class="relative py-16 md:py-32 px-6 overflow-hidden bg-gradient-to-b from-gray-50 via-brand-salmon-soft/25 to-gray-50"
             v-if="personalizedLoading || instructors.length > 0">

      <!-- decorative blurred blobs -->
      <div class="absolute w-[420px] h-[420px] rounded-full bg-brand-salmon/25 blur-[100px]
                  -top-32 -left-24 pointer-events-none" aria-hidden="true"></div>
      <div class="absolute w-[380px] h-[380px] rounded-full bg-brand-wine/15 blur-[110px]
                  bottom-0 -right-20 pointer-events-none" aria-hidden="true"></div>

      <!-- Loading state: evita el salto de layout mientras cargan instructoras y planes -->
      <div v-if="personalizedLoading" class="relative max-w-xl mx-auto flex flex-col items-center gap-4 py-24 text-center">
        <div class="w-10 h-10 rounded-full border-2 border-brand-wine border-t-transparent animate-spin"></div>
        <p class="text-sm text-gray-400">Cargando tu clase personalizada...</p>
      </div>

      <div v-else class="relative max-w-6xl mx-auto">

        <div class="max-w-xl mx-auto text-center mb-10 sm:mb-14">
          <AppLogo :height="26" class="mx-auto mb-6" />
          <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                      text-brand-coffee justify-center mb-3">
            <IconMessageCircle :size="14" />
            Clase personalizada
          </div>
          <h2 class="font-display font-light text-[clamp(2rem,4vw,2.8rem)] text-gray-900 leading-snug">
            ¿Prefieres algo a la medida? <br><em class="text-brand-wine">Hablemos</em>
          </h2>
          <p class="text-gray-500 text-sm mt-3 max-w-md mx-auto leading-relaxed">
            Además del catálogo, puedes armar un proceso solo tuyo: primero te escucho, después
            diseñamos el camino juntas, y solo entonces empieza el entrenamiento.
          </p>
          <div class="flex justify-center mt-5">
            <ShareButton url="https://eresvoz.online/cursos#clase-personalizada"
              title="Clase personalizada — eres·voz"
              text="Mira la clase personalizada de eres·voz: un proceso 1 a 1 diseñado a tu medida 🎤"
              :card-data="{
                kind: 'clase',
                title: 'Clase personalizada',
                subtitle: 'Un proceso 1 a 1, diseñado a tu medida',
                coverUrl: instructors[0]?.photo_url,
              }"
              accent="warm" />
          </div>
        </div>

        <!-- Who card -->
        <div class="relative max-w-3xl mx-auto mb-10 sm:mb-14 px-2">
          <div class="absolute -top-4 right-4 rotate-6 bg-brand-wine text-brand-cream font-display
                      font-semibold italic text-xs text-center leading-tight px-4 py-2 rounded-tl
                      rounded-tr-2xl rounded-bl-2xl rounded-br shadow-lg z-10">
            Aquí no hay<br>clases sueltas
          </div>
<div class="flex flex-col sm:flex-row items-center gap-5 bg-gradient-to-br from-white to-brand-salmon-soft/50
                       border border-brand-salmon/30 rounded-2xl shadow-card p-6 text-center sm:text-left">
            <div class="relative w-16 h-16 flex-none">
              <canvas ref="sonarCanvas" class="absolute pointer-events-none" style="inset:-32px; width:calc(100% + 64px); height:calc(100% + 64px);"></canvas>
              <img v-if="instructors[0]?.photo_url" :src="instructors[0].photo_url" :alt="instructors[0].full_name"
                   class="relative w-16 h-16 rounded-full object-cover border-4 border-white shadow" />
              <div v-else class="relative w-16 h-16 rounded-full bg-brand-salmon-soft flex items-center justify-center">
                <IconUser :size="24" class="text-brand-wine/50" />
              </div>
            </div>
            <div>
              <p class="font-display text-base font-semibold text-gray-900">{{ instructors[0]?.full_name }}</p>
              <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-wine mb-1.5">Fonoaudióloga · vocóloga</p>
              <p class="text-sm text-gray-600 leading-relaxed">
                Desde la fonoaudiología y la vocología, creo procesos personalizados donde tu voz se
                fortalece, se libera y se cuida con intención. Hay procesos reales para entrenar,
                restaurar o transformar tu voz.
              </p>
            </div>
          </div>
        </div>

        <!-- Animated voice wave divider -->
        <div class="relative max-w-3xl mx-auto mb-10 sm:mb-14 px-6">
          <canvas ref="claseWaveCanvas" class="relative w-full h-16 block"></canvas>
        </div>

        <!-- Steps -->
        <div class="relative max-w-3xl mx-auto flex flex-col mb-16">
          <div v-for="(step, i) in claseSteps" :key="step.title"
               class="grid grid-cols-[48px_1fr] sm:grid-cols-[68px_1fr] gap-5 py-7"
               :class="i > 0 ? 'border-t border-brand-salmon/25' : ''">
            <div class="sticker-num text-[2rem] sm:text-[2.75rem]" :data-text="String(i + 1).padStart(2, '0')"
                 :style="{ transform: `rotate(${i % 2 === 0 ? -5 : 5}deg)` }">
              {{ String(i + 1).padStart(2, '0') }}
            </div>
            <div>
              <h3 class="text-xl font-medium text-gray-900 mb-1.5">{{ step.title }}</h3>
              <p class="text-[14.5px] text-gray-600 leading-relaxed max-w-lg">{{ step.body }}</p>
              <a v-if="step.showWhatsapp" :href="waGeneralLink" target="_blank" rel="noopener"
                 class="inline-flex items-center gap-1.5 mt-2.5 text-xs font-semibold text-white
                        bg-brand-coffee hover:bg-brand-wine transition-colors px-3 py-1.5 rounded-full">
                <IconBrandWhatsapp :size="13" /> por WhatsApp — {{ displayPhone }}
              </a>
              <div v-if="step.topics" class="flex flex-wrap gap-2 mt-3.5">
                <span v-for="topic in step.topics" :key="topic"
                      class="text-[11.5px] font-medium px-3 py-1 rounded-full bg-brand-salmon-soft/50
                             border border-brand-salmon/40 text-brand-wine">
                  {{ topic }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Tiers (spans the full 6xl width, matching the catalog grid above) -->
        <div v-if="claseTiers.length > 0"
             class="relative bg-white/70 backdrop-blur-sm border border-brand-salmon/20 rounded-3xl
                    p-8 md:p-10 shadow-card"
             style="background-image: radial-gradient(rgba(109,41,60,0.08) 1.6px, transparent 1.6px); background-size: 22px 22px;">
          <div class="flex items-end justify-between gap-4 flex-wrap mb-8">
            <h3 class="font-display font-light text-2xl text-gray-900">
              Puntos de partida, <em class="text-brand-wine">no precios cerrados</em>
            </h3>
            <p class="text-xs text-gray-500 max-w-xs">
              Referencia para llegar a la conversación con una idea — el plan final se ajusta contigo.
            </p>
          </div>
          <div class="grid sm:grid-cols-3 gap-5">
            <a v-for="tier in claseTiers" :key="tier.id" :href="tierWaLink(tier)" target="_blank" rel="noopener"
               class="relative flex flex-col gap-3 rounded-2xl p-6 border transition-all duration-200
                      hover:-translate-y-1 hover:shadow-lg"
               :class="tier.featured
                 ? 'bg-gradient-to-br from-brand-wine to-[#4d1c2b] text-white border-brand-wine shadow-lg'
                 : 'bg-white border-brand-salmon/25 shadow-card'">
              <span v-if="tier.featured"
                    class="absolute -top-3 left-5 bg-brand-cream text-brand-wine text-[10px] font-bold
                           uppercase tracking-wide px-2.5 py-1 rounded-full shadow">
                Más elegido
              </span>
              <span class="text-[11px] uppercase tracking-wide"
                    :class="tier.featured ? 'text-brand-cream/70' : 'text-gray-400'">{{ tier.sessions_count }} sesiones</span>
              <h4 class="font-display text-lg font-medium" :class="tier.featured ? 'text-white' : 'text-gray-900'">{{ tier.name }}</h4>
              <p v-if="tier.description" class="text-[13px] leading-relaxed" :class="tier.featured ? 'text-brand-cream/80' : 'text-gray-500'">{{ tier.description }}</p>
              <div class="mt-auto font-display text-2xl" :class="tier.featured ? 'text-white' : 'text-gray-900'">
                ${{ Number(tier.price).toLocaleString('es-CO') }}
                <small class="font-sans text-xs font-normal" :class="tier.featured ? 'text-brand-cream/70' : 'text-gray-400'">{{ tier.currency }}</small>
              </div>
              <span class="text-xs font-semibold inline-flex items-center gap-1"
                    :class="tier.featured ? 'text-brand-salmon-soft' : 'text-brand-wine'">
                Hablar de este plan <IconArrowRight :size="13" />
              </span>
            </a>
          </div>
        </div>

        <div class="relative text-center mt-12">
          <a :href="waSessionLink" target="_blank" rel="noopener"
             class="inline-flex items-center gap-2 bg-brand-wine text-white font-semibold px-7 py-3.5
                    rounded-full hover:bg-brand-coffee transition-all duration-200 shadow-lg">
            ¿Prefieres una sola sesión? Empieza por ahí — $180.000 COP
          </a>
        </div>

      </div>
    </section>

  </div>
</template>

<style scoped>
/* Numeral estilo "sticker" dibujado a mano: relleno blanco + contorno negro grueso al frente,
   con una copia sólida detrás desplazada para simular la sombra en capas del portafolio. */
.sticker-num {
  position: relative;
  width: 48px;
  flex: none;
  font-family: 'Fraunces', Georgia, serif;
  font-weight: 900;
  font-size: 2rem;
  line-height: 1;
  color: #fff;
  -webkit-text-stroke: 3px #1a1210;
  paint-order: stroke fill;
}
@media (min-width: 640px) {
  .sticker-num {
    width: 56px;
    font-size: 2.75rem;
  }
}
.sticker-num::before {
  content: attr(data-text);
  position: absolute;
  top: 5px;
  left: 5px;
  z-index: -1;
  color: #1a1210;
  -webkit-text-stroke: 0;
}
@supports not (-webkit-text-stroke: 1px black) {
  .sticker-num { color: #1a1210; }
}
</style>
