<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useRouter } from 'vue-router'
import {
  IconLayoutDashboard, IconWaveSine, IconCalendarEvent,
  IconBooks, IconFileMusic, IconChartLine, IconSettings,
  IconMicrophone, IconFlame, IconCircleCheck, IconClock,
  IconBrandGoogle, IconUsers, IconExternalLink, IconMusic,
  IconPlayerStop, IconPlayerPlay, IconLogout, IconArrowRight,
  IconLock, IconLoader2,
} from '@tabler/icons-vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useCoursesStore } from '@/stores/courses'
import { useVocalAnalysis } from '@/composables/useVocalAnalysis'
import { supabase } from '@/lib/supabase'

const auth        = useAuthStore()
const subs        = useSubscriptionsStore()
const courseStore = useCoursesStore()
const router      = useRouter()

// Gate: user has no active subscription yet
const gated = computed(() => !subs.loading && subs.active.length === 0)

// ── Real data ────────────────────────────────────────────────────────────
const myCourses = computed(() =>
  subs.active
    .map(s => courseStore.courses.find(c => c.id === s.course_id))
    .filter(Boolean)
)

const firstCourseTitle = computed(() => myCourses.value[0]?.title ?? null)

async function signOut() {
  await auth.signOut()
  subs.clear()
  router.push('/')
}

onMounted(async () => {
  if (auth.user) {
    await Promise.all([
      subs.fetchSubscriptions(auth.user.id),
      courseStore.fetchCourses(),
    ])
  }
})

// ── Vocal analysis (real) ────────────────────────────────────────────────
const waveCanvas = ref<HTMLCanvasElement | null>(null)

const {
  isRecording,
  currentNote,
  currentOctave,
  currentFreq,
  fragmentTime,
  saving,
  error: analysisError,
  sessionNotes,
  FRAGMENT_SECONDS,
  lastRecordingPath,
  startRecording,
  stopRecording,
} = useVocalAnalysis(waveCanvas)

// ── Recordings ───────────────────────────────────────────────────────────
type Recording = {
  id: string
  note: string | null
  frequency: number | null
  notes_detected: string[] | null
  duration_seconds: number | null
  recorded_at: string | null
  audio_url: string | null
}

const recordings        = ref<Recording[]>([])
const recordingsLoading = ref(false)

async function fetchRecordings() {
  if (!auth.user || !supabase) return
  recordingsLoading.value = true
  const { data } = await supabase
    .from('recordings')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('recorded_at', { ascending: false })
    .limit(50)
  recordings.value        = data ?? []
  recordingsLoading.value = false
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

async function playAudio(pathOrUrl: string) {
  if (!supabase) return
  // Si hay una URL completa guardada (registros anteriores), extraer solo el path
  const path = pathOrUrl.includes('/audio-recordings/')
    ? pathOrUrl.split('/audio-recordings/')[1]
    : pathOrUrl
  const { data, error } = await supabase.storage
    .from('audio-recordings')
    .createSignedUrl(path, 3600)
  if (error || !data?.signedUrl) return
  new Audio(data.signedUrl).play()
}

// ── Sidebar ──────────────────────────────────────────────────────────────
const activeSection = ref('dashboard')
const nav = [
  { id: 'dashboard',  label: 'Panel principal', icon: IconLayoutDashboard },
  { id: 'analysis',   label: 'Análisis vocal',  icon: IconWaveSine },
  { id: 'sessions',   label: 'Mis sesiones',    icon: IconCalendarEvent },
  { id: 'courses',    label: 'Mis cursos',      icon: IconBooks },
  null,
  { id: 'recordings', label: 'Grabaciones',     icon: IconFileMusic },
  { id: 'progress',   label: 'Mi progreso',     icon: IconChartLine },
  null,
  { id: 'settings',   label: 'Configuración',   icon: IconSettings },
]

watch(activeSection, v => { if (v === 'recordings') fetchRecordings() })
watch(isRecording,   v => { if (!v && activeSection.value === 'recordings') fetchRecordings() })

// ── Demo upcoming session ────────────────────────────────────────────────
const upcomingSession = {
  day: '17', month: 'Jun', name: 'Técnica Vocal — Grupo B',
  time: '6:00 PM', platform: 'Google Meet', students: 8,
}
</script>

<template>
  <div class="min-h-screen bg-gray-50">

    <!-- ── LOADING ─────────────────────────────────────────────────────── -->
    <div v-if="subs.loading" class="min-h-screen flex items-center justify-center">
      <div class="flex items-center gap-3 text-sm text-gray-400">
        <IconLoader2 :size="18" class="animate-spin text-brand-mint" />
        Verificando suscripción...
      </div>
    </div>

    <!-- ── GATE: sin suscripción ────────────────────────────────────────── -->
    <div v-else-if="gated"
         class="min-h-screen flex items-center justify-center px-6 py-16">
      <div class="max-w-sm w-full text-center">
        <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100
                    flex items-center justify-center mx-auto mb-5">
          <IconLock :size="28" class="text-brand-teal" />
        </div>
        <h1 class="font-display font-light text-2xl text-gray-900 mb-2">
          Acceso restringido
        </h1>
        <p class="text-sm text-gray-400 leading-relaxed mb-7">
          Para acceder al aula necesitas una suscripción activa.<br>
          Elige un curso y completa tu inscripción.
        </p>
        <RouterLink to="/cursos" class="btn-primary justify-center">
          <IconArrowRight :size="16" />
          Ver cursos disponibles
        </RouterLink>
        <button @click="signOut"
                class="mt-4 text-xs text-gray-400 hover:text-gray-600 transition-colors block mx-auto">
          Cerrar sesión
        </button>
      </div>
    </div>

    <!-- ── AULA ─────────────────────────────────────────────────────────── -->
    <div v-else class="max-w-6xl mx-auto px-6 py-8">

      <!-- Page title -->
      <div class="mb-7">
        <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase text-brand-mint mb-1">
          <IconLayoutDashboard :size="13" />
          Panel del estudiante
        </div>
        <h1 class="font-display font-light text-3xl text-gray-900">
          Tu <em class="text-brand-teal">Aula</em> personal
        </h1>
      </div>

      <div class="flex gap-5 items-start">

        <!-- ── SIDEBAR ────────────────────────────────────────────────── -->
        <aside class="w-52 flex-shrink-0 hidden md:flex flex-col gap-1">
          <template v-for="(item, i) in nav" :key="i">
            <div v-if="item === null" class="h-px bg-gray-100 my-1" />
            <button
              v-else
              class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm
                     transition-all duration-150 text-left w-full"
              :class="activeSection === item.id
                ? 'bg-emerald-50 border border-brand-mint/30 text-gray-900 font-medium'
                : 'text-gray-500 hover:bg-white hover:text-gray-800'"
              @click="activeSection = item.id"
            >
              <component :is="item.icon" :size="17"
                         :class="activeSection === item.id ? 'text-brand-mint' : 'text-gray-300'" />
              {{ item.label }}
            </button>
          </template>
        </aside>

        <!-- ── MAIN CONTENT ───────────────────────────────────────────── -->
        <main class="flex-1 flex flex-col gap-4 min-w-0">

          <!-- Welcome bar — always visible -->
          <div class="card px-5 py-4 flex items-center justify-between
                      bg-gradient-to-r from-emerald-50/80 to-teal-50/40 border-brand-mint/30">
            <div class="flex items-center gap-3.5">
              <div class="w-11 h-11 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                          flex items-center justify-center text-white font-semibold font-display text-lg">
                {{ auth.avatarInitial }}
              </div>
              <div>
                <div class="font-display text-xl font-light text-gray-900">
                  Bienvenida, {{ auth.displayName || 'Estudiante' }}
                </div>
                <div v-if="subs.loading" class="text-xs text-gray-400">
                  Cargando suscripción...
                </div>
                <div v-else-if="firstCourseTitle"
                     class="flex items-center gap-1.5 text-xs text-brand-teal">
                  <IconCircleCheck :size="13" />
                  Suscripción activa · {{ firstCourseTitle }}
                </div>
                <div v-else class="text-xs text-gray-400">
                  Sin suscripción activa —
                  <RouterLink to="/cursos" class="text-brand-teal hover:underline">ver cursos</RouterLink>
                </div>
              </div>
            </div>
            <div class="hidden sm:flex items-center gap-2.5 bg-white border border-emerald-100
                        rounded-xl px-4 py-2.5">
              <IconFlame :size="22" class="text-brand-mint" />
              <div>
                <div class="font-display text-2xl font-light text-gray-900 leading-none">
                  {{ subs.active.length || '0' }}
                </div>
                <div class="text-[10px] text-gray-400 leading-tight">cursos<br>activos</div>
              </div>
            </div>
          </div>

          <!-- ── DASHBOARD ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'dashboard'">

            <div class="grid grid-cols-3 gap-4">
              <div class="card p-4">
                <div class="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center mb-3">
                  <IconBooks :size="17" class="text-brand-mint" />
                </div>
                <div class="font-display text-2xl font-light text-gray-900">
                  {{ subs.loading ? '…' : subs.active.length }}
                </div>
                <div class="text-xs text-gray-400 mt-0.5">Cursos activos</div>
              </div>
              <div class="card p-4">
                <div class="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center mb-3">
                  <IconMusic :size="17" class="text-brand-teal" />
                </div>
                <div class="font-display text-2xl font-light text-gray-900">Do–La</div>
                <div class="text-xs text-gray-400 mt-0.5">Rango vocal detectado</div>
              </div>
              <div class="card p-4">
                <div class="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center mb-3">
                  <IconCalendarEvent :size="17" class="text-gray-400" />
                </div>
                <div class="font-display text-2xl font-light text-gray-900">Jun 17</div>
                <div class="text-xs text-gray-400 mt-0.5">Próxima sesión</div>
              </div>
            </div>

            <!-- Upcoming session card -->
            <div class="card px-5 py-4 flex items-center gap-4">
              <div class="bg-emerald-50 border border-brand-mint/30 rounded-xl px-4 py-2.5
                          text-center flex-shrink-0">
                <div class="font-display text-3xl font-light text-gray-900 leading-none">
                  {{ upcomingSession.day }}
                </div>
                <div class="text-[10px] uppercase tracking-wider text-brand-mint font-semibold mt-0.5">
                  {{ upcomingSession.month }}
                </div>
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-1">
                  <IconBrandGoogle :size="15" class="text-brand-mint flex-shrink-0" />
                  {{ upcomingSession.name }}
                </div>
                <div class="flex flex-wrap gap-4 text-xs text-gray-400">
                  <span class="flex items-center gap-1">
                    <IconClock :size="13" />{{ upcomingSession.time }}
                  </span>
                  <span class="flex items-center gap-1">
                    <IconBrandGoogle :size="13" />{{ upcomingSession.platform }}
                  </span>
                  <span class="flex items-center gap-1">
                    <IconUsers :size="13" />{{ upcomingSession.students }} estudiantes
                  </span>
                </div>
              </div>
              <button class="btn-dark text-xs flex-shrink-0">
                <IconExternalLink :size="14" />
                Entrar
              </button>
            </div>

            <!-- Mis cursos preview -->
            <div v-if="myCourses.length > 0" class="card p-5">
              <div class="flex items-center justify-between mb-4">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconBooks :size="16" class="text-brand-mint" />
                  Mis cursos
                </div>
                <button class="text-xs text-brand-teal hover:underline"
                        @click="activeSection = 'courses'">Ver todos</button>
              </div>
              <div class="flex flex-col gap-2">
                <div v-for="course in myCourses.slice(0, 3)" :key="course.id"
                     class="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                  <div class="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                    <IconMusic :size="14" class="text-brand-teal" />
                  </div>
                  <span class="text-sm text-gray-800 flex-1 truncate">{{ course.title }}</span>
                  <AppBadge variant="active">Activo</AppBadge>
                </div>
              </div>
            </div>

          </template>

          <!-- ── ANÁLISIS VOCAL ─────────────────────────────────────────── -->
          <template v-if="activeSection === 'analysis'">
            <div class="card p-6 relative overflow-hidden">
              <div class="absolute -top-12 -right-12 w-44 h-44 rounded-full
                          bg-brand-mint opacity-[0.07] blur-3xl pointer-events-none" />

              <!-- Header -->
              <div class="flex items-center justify-between mb-5">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconWaveSine :size="18" class="text-brand-mint" />
                  Análisis de tono en vivo
                </div>
                <AppBadge :variant="isRecording ? 'live' : 'level'">
                  <IconMicrophone :size="11" />
                  {{ isRecording ? 'Grabando' : 'Inactivo' }}
                </AppBadge>
              </div>

              <!-- Error de micrófono -->
              <div v-if="analysisError"
                   class="bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl px-4 py-3 mb-4">
                {{ analysisError }}
              </div>

              <!-- Canvas waveform -->
              <div class="bg-emerald-50/60 rounded-xl px-3 py-2 mb-5 h-16 flex items-center">
                <canvas ref="waveCanvas" class="w-full h-full" width="600" height="56" />
              </div>

              <!-- Nota + frecuencia + progreso fragmento -->
              <div class="flex gap-6 items-start">
                <div class="flex-1 min-w-0">
                  <div class="flex items-baseline gap-2 mb-1">
                    <span class="font-display text-5xl font-light text-gray-900 leading-none tabular-nums">
                      {{ currentNote }}
                    </span>
                    <span v-if="isRecording && currentFreq > 0" class="text-brand-teal font-semibold text-base">
                      oct. {{ currentOctave }}
                    </span>
                    <span v-if="isRecording && currentFreq > 0" class="text-gray-300 text-sm ml-1">
                      {{ currentFreq }} Hz
                    </span>
                  </div>

                  <div v-if="isRecording" class="mt-3">
                    <div class="flex items-center justify-between text-[10px] text-gray-400 mb-1">
                      <span class="flex items-center gap-1">
                        <IconClock :size="12" />
                        Fragmento {{ fragmentTime }}s / {{ FRAGMENT_SECONDS }}s
                      </span>
                      <span v-if="saving" class="text-brand-mint">Guardando…</span>
                    </div>
                    <div class="h-1 bg-gray-100 rounded-full overflow-hidden">
                      <div class="h-full bg-brand-mint rounded-full transition-all duration-1000"
                           :style="{ width: (fragmentTime / FRAGMENT_SECONDS * 100) + '%' }" />
                    </div>
                  </div>
                </div>

                <div class="flex-shrink-0">
                  <div class="text-[10px] uppercase tracking-wider text-gray-400 mb-2">Notas detectadas</div>
                  <div class="flex flex-wrap gap-1.5 max-w-[160px]">
                    <span v-for="n in sessionNotes" :key="n.note"
                          :class="n.on ? 'note-chip-on' : 'note-chip-off'">
                      {{ n.note }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="mt-5 flex items-center gap-3 flex-wrap">
                <button v-if="!isRecording"
                        class="flex items-center gap-2 text-sm font-medium text-white
                               bg-brand-teal hover:bg-brand-teal/90 px-5 py-2.5 rounded-full transition-colors"
                        @click="startRecording">
                  <IconMicrophone :size="15" />
                  Iniciar análisis
                </button>
                <button v-else
                        class="flex items-center gap-2 text-sm text-gray-400
                               hover:text-red-500 transition-colors px-3 py-2.5"
                        @click="stopRecording">
                  <IconPlayerStop :size="15" />
                  Detener y guardar
                </button>

                <!-- Reproducir última grabación -->
                <button v-if="!isRecording && lastRecordingPath"
                        class="flex items-center gap-2 text-sm font-medium text-brand-teal
                               border border-brand-mint/40 hover:bg-emerald-50 px-5 py-2.5
                               rounded-full transition-colors"
                        @click="playAudio(lastRecordingPath)">
                  <IconPlayerPlay :size="15" />
                  Reproducir grabación
                </button>

                <span v-if="saving" class="text-xs text-brand-mint animate-pulse">
                  Guardando grabación…
                </span>
              </div>
            </div>
          </template>

          <!-- ── MIS SESIONES ───────────────────────────────────────────── -->
          <template v-if="activeSection === 'sessions'">
            <div class="card p-6">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-5">
                <IconCalendarEvent :size="18" class="text-brand-mint" />
                Próximas sesiones
              </div>

              <div class="flex items-center gap-4 p-4 rounded-xl border border-brand-mint/20 bg-emerald-50/30">
                <div class="bg-white border border-brand-mint/30 rounded-xl px-4 py-2.5
                            text-center flex-shrink-0">
                  <div class="font-display text-3xl font-light text-gray-900 leading-none">17</div>
                  <div class="text-[10px] uppercase tracking-wider text-brand-mint font-semibold mt-0.5">Jun</div>
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-1">
                    <IconBrandGoogle :size="15" class="text-brand-mint flex-shrink-0" />
                    Técnica Vocal — Grupo B
                  </div>
                  <div class="flex flex-wrap gap-4 text-xs text-gray-400">
                    <span class="flex items-center gap-1"><IconClock :size="13" />6:00 PM</span>
                    <span class="flex items-center gap-1"><IconBrandGoogle :size="13" />Google Meet</span>
                    <span class="flex items-center gap-1"><IconUsers :size="13" />8 estudiantes</span>
                  </div>
                </div>
                <button class="btn-dark text-xs flex-shrink-0">
                  <IconExternalLink :size="14" />
                  Entrar
                </button>
              </div>

              <p class="text-xs text-gray-300 text-center mt-6">
                El enlace de Google Meet estará disponible 15 minutos antes de la sesión.
              </p>
            </div>
          </template>

          <!-- ── MIS CURSOS ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'courses'">
            <div class="card p-6">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-5">
                <IconBooks :size="18" class="text-brand-mint" />
                Mis cursos activos
              </div>

              <div v-if="subs.loading" class="text-sm text-gray-400 py-8 text-center">
                Cargando cursos...
              </div>

              <div v-else-if="myCourses.length === 0" class="text-center py-10">
                <div class="font-display text-lg font-light text-gray-400 mb-3">
                  Aún no tienes cursos activos
                </div>
                <RouterLink to="/cursos" class="btn-primary text-sm">
                  <IconArrowRight :size="15" />
                  Ver cursos disponibles
                </RouterLink>
              </div>

              <div v-else class="flex flex-col gap-3">
                <div v-for="course in myCourses" :key="course.id"
                     class="flex items-center gap-4 p-4 rounded-xl border border-gray-100
                            hover:border-brand-mint/30 transition-colors bg-white">
                  <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100
                              flex items-center justify-center flex-shrink-0">
                    <IconMusic :size="18" class="text-brand-teal" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold text-gray-900 truncate">{{ course.title }}</div>
                    <div class="text-xs text-gray-400 mt-0.5">
                      {{
                        course.level === 'beginner' ? 'Básico'
                        : course.level === 'intermediate' ? 'Intermedio'
                        : 'Avanzado'
                      }}
                    </div>
                  </div>
                  <AppBadge variant="active">Activo</AppBadge>
                </div>
              </div>
            </div>
          </template>

          <!-- ── GRABACIONES ────────────────────────────────────────────── -->
          <template v-if="activeSection === 'recordings'">
            <div class="card p-6">
              <div class="flex items-center justify-between mb-5">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconFileMusic :size="18" class="text-brand-mint" />
                  Mis grabaciones
                </div>
                <button class="btn-primary text-xs px-4 py-2" @click="activeSection = 'analysis'">
                  <IconMicrophone :size="14" />
                  Nueva grabación
                </button>
              </div>

              <!-- Cargando -->
              <div v-if="recordingsLoading" class="py-10 text-center text-sm text-gray-400">
                Cargando grabaciones...
              </div>

              <!-- Sin grabaciones -->
              <div v-else-if="recordings.length === 0" class="flex flex-col items-center py-12 gap-3">
                <div class="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center">
                  <IconFileMusic :size="22" class="text-brand-mint" />
                </div>
                <p class="text-sm text-gray-400 text-center max-w-xs">
                  Aún no tienes grabaciones. Ve al análisis vocal y presiona <strong>Iniciar análisis</strong>.
                </p>
              </div>

              <!-- Lista de grabaciones -->
              <div v-else class="flex flex-col gap-2">
                <div v-for="rec in recordings" :key="rec.id"
                     class="flex items-center gap-4 p-4 rounded-xl border border-gray-100
                            hover:border-brand-mint/30 transition-colors bg-white">
                  <!-- Nota principal -->
                  <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100
                              flex items-center justify-center flex-shrink-0">
                    <span class="font-display text-lg font-semibold text-brand-teal">
                      {{ rec.note || '—' }}
                    </span>
                  </div>

                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 mb-0.5">
                      <span class="text-sm font-semibold text-gray-900">
                        {{ rec.frequency ? rec.frequency + ' Hz' : 'Sin tono' }}
                      </span>
                      <span class="text-xs text-gray-400">·</span>
                      <span class="text-xs text-gray-400">{{ rec.duration_seconds }}s</span>
                    </div>
                    <!-- Notas detectadas -->
                    <div class="flex flex-wrap gap-1 mt-1">
                      <span v-for="n in rec.notes_detected" :key="n"
                            class="text-[10px] bg-emerald-50 text-brand-teal border border-brand-mint/30
                                   px-1.5 py-0.5 rounded-md font-medium">
                        {{ n }}
                      </span>
                    </div>
                  </div>

                  <!-- Fecha + reproducir -->
                  <div class="flex flex-col items-end gap-2 flex-shrink-0">
                    <div class="text-xs text-gray-400">
                      {{ rec.recorded_at ? formatDate(rec.recorded_at) : '—' }}
                    </div>
                    <button v-if="rec.audio_url"
                            @click="playAudio(rec.audio_url!)"
                            class="flex items-center gap-1 text-xs text-brand-teal
                                   hover:text-brand-mint transition-colors font-medium">
                      <IconPlayerPlay :size="13" />
                      Reproducir
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ── PROGRESO ───────────────────────────────────────────────── -->
          <template v-if="activeSection === 'progress'">
            <div class="card p-6 flex flex-col items-center py-16 gap-4">
              <div class="w-14 h-14 rounded-2xl bg-teal-50 flex items-center justify-center">
                <IconChartLine :size="26" class="text-brand-teal" />
              </div>
              <div class="font-display text-lg font-light text-gray-700">Historial de progreso</div>
              <p class="text-sm text-gray-400 max-w-xs text-center leading-relaxed">
                Aquí verás tu mapa de evolución vocal: notas, frecuencias y tendencias sesión a sesión.
              </p>
            </div>
          </template>

          <!-- ── CONFIGURACIÓN ──────────────────────────────────────────── -->
          <template v-if="activeSection === 'settings'">
            <div class="card p-6 flex flex-col gap-5">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <IconSettings :size="18" class="text-brand-mint" />
                Configuración de cuenta
              </div>

              <div class="flex items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100">
                <div class="w-12 h-12 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                            flex items-center justify-center text-white font-semibold font-display text-lg">
                  {{ auth.avatarInitial }}
                </div>
                <div>
                  <div class="font-medium text-gray-900">{{ auth.displayName }}</div>
                  <div class="text-xs text-gray-400 mt-0.5">{{ auth.user?.email }}</div>
                </div>
              </div>

              <div class="h-px bg-gray-100" />

              <button @click="signOut"
                      class="flex items-center gap-2 text-sm text-red-500 hover:text-red-600
                             hover:bg-red-50 px-4 py-2.5 rounded-xl transition-colors w-fit">
                <IconLogout :size="16" />
                Cerrar sesión
              </button>
            </div>
          </template>

        </main>
      </div>
    </div><!-- /aula -->

  </div>
</template>
