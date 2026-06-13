<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { RealtimeChannel } from '@supabase/supabase-js'
import {
  IconArrowLeft, IconExternalLink, IconMicrophone,
  IconPlayerPlay, IconPlayerPause, IconLoader2,
  IconWaveSine, IconClock, IconUser, IconCalendarEvent,
  IconBrandGoogle, IconVideo, IconUsers,
} from '@tabler/icons-vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import type { StudentPresence } from '@/composables/useClassPresence'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const sessionId = route.params.id as string

// ── Types ────────────────────────────────────────────────────────────────
type SessionInfo = {
  id: string
  starts_at: string
  ends_at: string | null
  meet_link: string | null
  platform: string
  course_id: string
  courses: { title: string } | null
}

type Participant = {
  user_id: string
  profiles: { full_name: string | null; avatar_url: string | null } | null
}

type Recording = {
  id: string; user_id: string; note: string | null
  frequency: number | null; recorded_at: string | null
  audio_url: string | null; notes_detected: string[] | null
}

// ── State ────────────────────────────────────────────────────────────────
const sessionInfo    = ref<SessionInfo | null>(null)
const participants   = ref<Participant[]>([])
const recordings     = ref<Recording[]>([])
const loading        = ref(true)

// ── Realtime presence ─────────────────────────────────────────────────────
const presenceMap = ref<Record<string, StudentPresence>>({})
let channel: RealtimeChannel | null = null

function subscribeToSession() {
  if (!supabase) return
  channel = supabase.channel(`session:${sessionId}`, {
    config: { presence: { key: auth.user!.id } },
  })

  channel.on('presence', { event: 'sync' }, () => {
    const state = channel!.presenceState<StudentPresence>()
    const map: Record<string, StudentPresence> = {}
    Object.values(state).flat().forEach(p => { map[p.userId] = p })
    presenceMap.value = map
  })

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel!.track({
        userId:      auth.user!.id,
        displayName: auth.displayName,
        avatarUrl:   auth.avatarUrl,
        isRecording: false,
        role:        auth.isAdmin ? 'instructor' : 'student',
      } satisfies StudentPresence)
    }
  })
}

// ── Data loading ──────────────────────────────────────────────────────────
async function loadSession() {
  if (!supabase) return
  loading.value = true

  // Load session info
  const { data: sess } = await supabase
    .from('sessions')
    .select('*, courses(title)')
    .eq('id', sessionId)
    .single()
  sessionInfo.value = sess as unknown as SessionInfo

  // Participants: admin sees all enrolled students, student sees only themselves
  if (auth.isAdmin && sess) {
    const { data: subs } = await supabase
      .from('subscriptions')
      .select('user_id')
      .eq('course_id', sess.course_id)
      .eq('status', 'active')

    const userIds = (subs ?? []).map(s => s.user_id)
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', userIds)
      participants.value = (profiles ?? []).map(p => ({
        user_id: p.id,
        profiles: { full_name: p.full_name, avatar_url: p.avatar_url },
      }))
    }
  } else {
    // Student only sees themselves
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url')
      .eq('id', auth.user!.id)
      .single()
    participants.value = profile
      ? [{ user_id: profile.id, profiles: { full_name: profile.full_name, avatar_url: profile.avatar_url } }]
      : []
  }

  // Load recordings for participants
  const pIds = participants.value.map(p => p.user_id)
  if (pIds.length > 0) {
    const { data } = await supabase
      .from('recordings')
      .select('*')
      .in('user_id', pIds)
      .order('recorded_at', { ascending: false })
    recordings.value = (data ?? []) as Recording[]
  }

  loading.value = false
  subscribeToSession()
}

function latestRecording(userId: string) {
  return recordings.value.find(r => r.user_id === userId) ?? null
}

// ── Playback ──────────────────────────────────────────────────────────────
const loadingId = ref<string | null>(null)
const playingId = ref<string | null>(null)
let currentAudio: HTMLAudioElement | null = null

async function playRecording(recId: string, audioUrl: string) {
  if (!supabase) return
  if (playingId.value === recId && currentAudio) { currentAudio.pause(); return }
  if (currentAudio) { currentAudio.pause(); currentAudio = null; playingId.value = null }

  loadingId.value = recId
  const path = audioUrl.includes('/audio-recordings/')
    ? audioUrl.split('/audio-recordings/')[1]
    : audioUrl
  const { data } = await supabase.storage.from('audio-recordings').createSignedUrl(path, 3600)
  loadingId.value = null
  if (!data?.signedUrl) return

  const audio = new Audio(data.signedUrl)
  currentAudio = audio
  audio.onplay  = () => { playingId.value = recId }
  audio.onpause = () => { playingId.value = null }
  audio.onended = () => { playingId.value = null; currentAudio = null }
  audio.play()
}

// ── Helpers ───────────────────────────────────────────────────────────────
const onlineCount    = computed(() => Object.keys(presenceMap.value).length)
const recordingCount = computed(() =>
  Object.values(presenceMap.value).filter(p => p.isRecording).length
)

const platformLabel: Record<string, string> = {
  meet:  'Google Meet',
  zoom:  'Zoom',
  teams: 'Microsoft Teams',
}

const platformIcon = computed(() => {
  const p = sessionInfo.value?.platform
  if (p === 'zoom')  return IconVideo
  if (p === 'teams') return IconUsers
  return IconBrandGoogle
})

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    weekday: 'long', day: '2-digit', month: 'long',
    hour: '2-digit', minute: '2-digit',
  })
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
}

function displayName(p: Participant) {
  return p.profiles?.full_name ?? 'Estudiante'
}

function avatarInitial(p: Participant) {
  return (displayName(p)[0] ?? '?').toUpperCase()
}

onMounted(loadSession)
onUnmounted(() => {
  if (channel && supabase) supabase.removeChannel(channel)
  if (currentAudio) { currentAudio.pause(); currentAudio = null }
})
</script>

<template>
  <div class="min-h-screen bg-gray-50">

    <!-- Navbar -->
    <header class="sticky top-0 z-40 h-14 bg-white border-b border-gray-100
                   flex items-center px-6 gap-4 flex-shrink-0">
      <button @click="router.back()"
              class="w-8 h-8 rounded-xl border border-gray-200 flex items-center justify-center
                     hover:bg-gray-50 transition-colors text-gray-400 flex-shrink-0">
        <IconArrowLeft :size="16" />
      </button>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-[2px] text-brand-mint mb-0.5">
          <IconCalendarEvent :size="12" /> Sesión individual
        </div>
        <h1 class="text-sm font-semibold text-gray-900 truncate">
          {{ sessionInfo?.courses?.title ?? 'Cargando...' }}
        </h1>
      </div>
      <!-- Live indicators -->
      <div v-if="!loading" class="flex items-center gap-2 flex-shrink-0">
        <div class="flex items-center gap-1.5 text-xs font-medium bg-white border
                    border-gray-100 rounded-xl px-3 py-1.5">
          <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
          {{ onlineCount }} en línea
        </div>
        <div v-if="recordingCount > 0"
             class="flex items-center gap-1.5 text-xs font-semibold text-red-500
                    bg-red-50 border border-red-100 rounded-xl px-3 py-1.5">
          <span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
          Grabando
        </div>
      </div>
    </header>

    <div class="max-w-4xl mx-auto px-6 py-8 flex flex-col gap-6">

      <!-- Loading -->
      <div v-if="loading" class="flex items-center justify-center py-24">
        <IconLoader2 :size="28" class="text-brand-mint animate-spin" />
      </div>

      <template v-else-if="sessionInfo">

        <!-- Session info card + meet button -->
        <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col md:flex-row md:items-center gap-5">
          <div class="flex-1 min-w-0">
            <div class="text-xs font-bold uppercase tracking-[2px] text-gray-400 mb-1">Detalles de la sesión</div>
            <h2 class="font-display text-xl font-light text-gray-900 mb-3">
              {{ sessionInfo.courses?.title }}
            </h2>
            <div class="flex flex-wrap gap-4 text-sm text-gray-500">
              <span class="flex items-center gap-1.5">
                <IconClock :size="15" class="text-brand-mint" />
                {{ fmtDate(sessionInfo.starts_at) }}
              </span>
              <span v-if="sessionInfo.ends_at" class="flex items-center gap-1.5 text-gray-400">
                hasta {{ fmtTime(sessionInfo.ends_at) }}
              </span>
              <span class="flex items-center gap-1.5">
                <component :is="platformIcon" :size="15" class="text-brand-mint" />
                {{ platformLabel[sessionInfo.platform] ?? sessionInfo.platform }}
              </span>
            </div>
          </div>

          <!-- Meet button -->
          <div class="flex-shrink-0">
            <a v-if="sessionInfo.meet_link"
               :href="sessionInfo.meet_link"
               target="_blank"
               class="inline-flex items-center gap-2.5 bg-gradient-to-r from-brand-mint to-brand-teal
                      text-white font-semibold text-sm px-6 py-3 rounded-xl
                      hover:opacity-90 transition-opacity shadow-md shadow-brand-mint/20">
              <component :is="platformIcon" :size="18" />
              Entrar a {{ platformLabel[sessionInfo.platform] ?? 'la sesión' }}
              <IconExternalLink :size="14" class="opacity-70" />
            </a>
            <div v-else class="text-sm text-gray-400 bg-gray-50 border border-gray-200 rounded-xl px-5 py-3 text-center">
              El enlace estará disponible<br>15 min antes de la sesión
            </div>
          </div>
        </div>

        <!-- Participants section -->
        <div>
          <div class="text-xs font-bold uppercase tracking-[2px] text-gray-400 mb-4">
            {{ auth.isAdmin ? 'Estudiantes inscritos' : 'Mi sesión' }}
          </div>

          <div v-if="participants.length === 0"
               class="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">
            <IconUser :size="32" class="mx-auto mb-3 opacity-30" />
            <p class="text-sm">No hay participantes inscritos aún.</p>
          </div>

          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div v-for="p in participants" :key="p.user_id"
                 class="bg-white rounded-2xl border shadow-sm transition-all duration-200 overflow-hidden"
                 :class="presenceMap[p.user_id]?.isRecording
                   ? 'border-red-200 shadow-red-50'
                   : presenceMap[p.user_id]
                     ? 'border-emerald-200'
                     : 'border-gray-100'">

              <!-- Participant header -->
              <div class="flex items-center gap-4 p-5 pb-4">
                <div class="relative flex-shrink-0">
                  <div class="w-14 h-14 rounded-full overflow-hidden bg-gradient-to-br
                              from-emerald-50 to-teal-100 flex items-center justify-center
                              ring-2 transition-all duration-300"
                       :class="presenceMap[p.user_id]?.isRecording
                         ? 'ring-red-300'
                         : presenceMap[p.user_id]
                           ? 'ring-brand-mint/50'
                           : 'ring-transparent'">
                    <img v-if="p.profiles?.avatar_url"
                         :src="p.profiles.avatar_url"
                         class="w-full h-full object-cover" />
                    <span v-else class="font-display text-xl font-semibold text-brand-teal">
                      {{ avatarInitial(p) }}
                    </span>
                  </div>
                  <span class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white"
                        :class="presenceMap[p.user_id]?.isRecording
                          ? 'bg-red-400'
                          : presenceMap[p.user_id]
                            ? 'bg-emerald-400'
                            : 'bg-gray-300'">
                  </span>
                </div>

                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-gray-900 text-sm truncate">
                    {{ displayName(p) }}
                  </div>
                  <div class="text-xs mt-0.5">
                    <span v-if="presenceMap[p.user_id]?.isRecording" class="text-red-400 font-medium flex items-center gap-1">
                      <span class="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse inline-block"></span>
                      Analizando voz...
                    </span>
                    <span v-else-if="presenceMap[p.user_id]" class="text-emerald-500 font-medium">En línea</span>
                    <span v-else class="text-gray-400">Desconectado</span>
                  </div>
                </div>

                <!-- GRABANDO badge -->
                <div v-if="presenceMap[p.user_id]?.isRecording"
                     class="flex items-center gap-1 text-[10px] font-bold text-red-500
                            bg-red-50 border border-red-200 rounded-full px-2 py-0.5 flex-shrink-0">
                  <span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                  GRABANDO
                </div>
              </div>

              <!-- Latest recording -->
              <template v-if="latestRecording(p.user_id)">
                <div class="border-t border-gray-50 px-5 py-4 bg-gray-50/50">
                  <div class="flex items-center justify-between text-[10px] text-gray-400 mb-2.5">
                    <span class="flex items-center gap-1">
                      <IconWaveSine :size="11" />
                      Última grabación
                    </span>
                    <span class="flex items-center gap-0.5">
                      <IconClock :size="10" />
                      {{ new Date(latestRecording(p.user_id)!.recorded_at!).toLocaleString('es-CO', {
                           day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                         }) }}
                    </span>
                  </div>

                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-3">
                      <span class="font-display text-2xl font-semibold text-brand-teal">
                        {{ latestRecording(p.user_id)!.note ?? '—' }}
                      </span>
                      <span class="text-xs text-gray-400">
                        {{ latestRecording(p.user_id)!.frequency
                            ? latestRecording(p.user_id)!.frequency + ' Hz'
                            : '' }}
                      </span>
                    </div>
                    <button v-if="latestRecording(p.user_id)!.audio_url"
                            @click="playRecording(latestRecording(p.user_id)!.id, latestRecording(p.user_id)!.audio_url!)"
                            class="relative w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200"
                            :class="playingId === latestRecording(p.user_id)!.id
                              ? 'bg-brand-mint/20 hover:bg-brand-mint/30'
                              : 'bg-brand-mint/10 hover:bg-brand-mint/20'">
                      <span v-if="playingId === latestRecording(p.user_id)!.id"
                            class="absolute inset-0 rounded-full bg-brand-mint/20 animate-ping"></span>
                      <IconLoader2 v-if="loadingId === latestRecording(p.user_id)!.id"
                                   :size="14" class="text-brand-teal animate-spin relative z-10" />
                      <IconPlayerPause v-else-if="playingId === latestRecording(p.user_id)!.id"
                                       :size="14" class="text-brand-teal relative z-10" />
                      <IconPlayerPlay v-else :size="14" class="text-brand-teal relative z-10" />
                    </button>
                  </div>

                  <!-- Notes chips -->
                  <div class="flex flex-wrap gap-1 mt-2">
                    <span v-for="n in (latestRecording(p.user_id)!.notes_detected ?? []).slice(0, 6)"
                          :key="n"
                          class="text-[9px] bg-emerald-50 text-brand-teal border border-brand-mint/20
                                 px-1.5 py-0.5 rounded font-medium">
                      {{ n }}
                    </span>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="border-t border-gray-50 px-5 py-3 text-center">
                  <p class="text-[11px] text-gray-300 flex items-center justify-center gap-1.5">
                    <IconMicrophone :size="12" />
                    Sin grabaciones en esta sesión
                  </p>
                </div>
              </template>
            </div>
          </div>
        </div>

      </template>
    </div>
  </div>
</template>
