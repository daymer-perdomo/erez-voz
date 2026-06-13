<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import type { RealtimeChannel } from '@supabase/supabase-js'
import {
  IconArrowLeft, IconUsers, IconMicrophone, IconPlayerPlay, IconPlayerPause,
  IconLoader2, IconWaveSine, IconClock,
} from '@tabler/icons-vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import type { StudentPresence } from '@/composables/useClassPresence'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const classId = route.params.id as string

// ── Class info ───────────────────────────────────────────────────────────
type ClassInfo = { id: string; title: string; description: string | null; slug: string }
type Member = {
  user_id: string
  joined_at: string
  profiles: { full_name: string | null; avatar_url: string | null } | null
}
type Recording = {
  id: string; user_id: string; note: string | null
  frequency: number | null; recorded_at: string | null; audio_url: string | null
  notes_detected: string[] | null
}

const classInfo  = ref<ClassInfo | null>(null)
const members    = ref<Member[]>([])
const recordings = ref<Recording[]>([])
const loading    = ref(true)

// ── Realtime presence ────────────────────────────────────────────────────
const presenceMap = ref<Record<string, StudentPresence>>({})
let channel: RealtimeChannel | null = null

function subscribeToClassroom() {
  if (!supabase) return
  channel = supabase.channel(`classroom:${classId}`, {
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
      // Instructor/admin tracks themselves (not as a recording student)
      await channel!.track({
        userId:      auth.user!.id,
        displayName: auth.displayName,
        avatarUrl:   auth.avatarUrl,
        isRecording: false,
        role:        'instructor',
      } satisfies StudentPresence)
    }
  })
}

// ── Data loading ─────────────────────────────────────────────────────────
async function loadClassroom() {
  if (!supabase) return
  loading.value = true

  const [cls, mem] = await Promise.all([
    supabase.from('group_classes').select('id,title,description,slug').eq('id', classId).single(),
    supabase.from('group_class_members')
      .select('user_id, joined_at')
      .eq('class_id', classId)
      .order('joined_at'),
  ])

  classInfo.value = cls.data

  // Fetch profiles separately to avoid FK join issues
  const rawMembers = mem.data ?? []
  const userIds = rawMembers.map(m => m.user_id)
  let profileMap: Record<string, { full_name: string | null; avatar_url: string | null }> = {}
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url')
      .in('id', userIds)
    ;(profiles ?? []).forEach(p => { profileMap[p.id] = { full_name: p.full_name, avatar_url: p.avatar_url } })
  }
  members.value = rawMembers.map(m => ({
    user_id: m.user_id,
    joined_at: m.joined_at,
    profiles: profileMap[m.user_id] ?? null,
  }))

  // Load latest recording per member
  const memberIds = members.value.map(m => m.user_id)
  if (memberIds.length > 0) {
    const { data } = await supabase
      .from('recordings')
      .select('*')
      .in('user_id', memberIds)
      .order('recorded_at', { ascending: false })
    recordings.value = (data ?? []) as Recording[]
  }

  loading.value = false
  subscribeToClassroom()
}

function latestRecording(userId: string) {
  return recordings.value.find(r => r.user_id === userId) ?? null
}

// ── Playback ─────────────────────────────────────────────────────────────
const loadingId = ref<string | null>(null)
const playingId = ref<string | null>(null)
let currentAudio: HTMLAudioElement | null = null

async function playRecording(recId: string, audioUrl: string) {
  if (!supabase) return

  if (playingId.value === recId && currentAudio) {
    currentAudio.pause()
    return
  }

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
  audio.onplay   = () => { playingId.value = recId }
  audio.onpause  = () => { playingId.value = null }
  audio.onended  = () => { playingId.value = null; currentAudio = null }
  audio.play()
}

// ── Helpers ──────────────────────────────────────────────────────────────
const onlineCount   = computed(() => Object.keys(presenceMap.value).length)
const recordingCount = computed(() =>
  Object.values(presenceMap.value).filter(p => p.isRecording).length
)

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function displayName(m: Member) {
  return m.profiles?.full_name ?? 'Estudiante'
}

function avatarInitial(m: Member) {
  return (displayName(m)[0] ?? '?').toUpperCase()
}

onMounted(loadClassroom)
onUnmounted(() => {
  if (channel && supabase) supabase.removeChannel(channel)
  if (currentAudio) { currentAudio.pause(); currentAudio = null }
})
</script>

<template>
  <div class="min-h-screen bg-gray-50 py-8 px-6">
    <div class="max-w-6xl mx-auto">

      <!-- Loading -->
      <div v-if="loading" class="flex items-center justify-center py-24">
        <IconLoader2 :size="28" class="text-brand-mint animate-spin" />
      </div>

      <template v-else-if="classInfo">
        <!-- Header -->
        <div class="flex items-center gap-4 mb-8">
          <button @click="router.back()"
                  class="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center
                         hover:bg-white transition-colors text-gray-400">
            <IconArrowLeft :size="17" />
          </button>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 text-xs font-medium tracking-[2px] uppercase
                        text-brand-mint mb-0.5">
              <IconUsers :size="13" /> Sala en vivo
            </div>
            <h1 class="font-display font-light text-2xl text-gray-900 truncate">
              {{ classInfo.title }}
            </h1>
          </div>
          <!-- Live stats -->
          <div class="flex items-center gap-3 flex-shrink-0">
            <div class="flex items-center gap-1.5 text-xs font-medium bg-white border
                        border-gray-100 rounded-xl px-3 py-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
              {{ onlineCount }} en línea
            </div>
            <div v-if="recordingCount > 0"
                 class="flex items-center gap-1.5 text-xs font-semibold text-red-500
                        bg-red-50 border border-red-100 rounded-xl px-3 py-2">
              <span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
              {{ recordingCount }} grabando
            </div>
            <div class="text-xs text-gray-400 bg-white border border-gray-100 rounded-xl px-3 py-2">
              {{ members.length }} estudiantes
            </div>
          </div>
        </div>

        <!-- Empty -->
        <div v-if="members.length === 0"
             class="card p-16 text-center text-gray-400">
          <IconUsers :size="36" class="mx-auto mb-3 opacity-30" />
          <p class="text-sm">Nadie se ha unido todavía.</p>
          <p class="text-xs mt-1">Comparte el link desde el panel admin.</p>
        </div>

        <!-- Student Grid -->
        <div v-else class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div v-for="member in members" :key="member.user_id"
               class="card p-5 flex flex-col items-center gap-3 relative
                      transition-all duration-200"
               :class="presenceMap[member.user_id]?.isRecording
                 ? 'border-red-200 shadow-md shadow-red-50'
                 : presenceMap[member.user_id]
                   ? 'border-emerald-200'
                   : ''">

            <!-- GRABANDO badge -->
            <div v-if="presenceMap[member.user_id]?.isRecording"
                 class="absolute top-3 right-3 flex items-center gap-1 text-[10px] font-bold
                        text-red-500 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
              <span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
              GRABANDO
            </div>

            <!-- Avatar -->
            <div class="relative">
              <div class="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br
                          from-emerald-50 to-teal-100 flex items-center justify-center
                          ring-2 transition-all duration-300"
                   :class="presenceMap[member.user_id]?.isRecording
                     ? 'ring-red-300'
                     : presenceMap[member.user_id]
                       ? 'ring-brand-mint/50'
                       : 'ring-transparent'">
                <img v-if="member.profiles?.avatar_url"
                     :src="member.profiles.avatar_url"
                     class="w-full h-full object-cover" />
                <span v-else class="font-display text-2xl font-semibold text-brand-teal">
                  {{ avatarInitial(member) }}
                </span>
              </div>

              <!-- Online dot -->
              <span class="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full border-2 border-white"
                    :class="presenceMap[member.user_id]?.isRecording
                      ? 'bg-red-400'
                      : presenceMap[member.user_id]
                        ? 'bg-emerald-400'
                        : 'bg-gray-300'">
              </span>
            </div>

            <!-- Name -->
            <div class="text-center min-w-0 w-full">
              <p class="text-sm font-semibold text-gray-900 truncate">
                {{ displayName(member) }}
              </p>
              <p class="text-[10px] text-gray-400 mt-0.5">
                <span v-if="presenceMap[member.user_id]?.isRecording" class="text-red-400 font-medium">
                  Analizando voz...
                </span>
                <span v-else-if="presenceMap[member.user_id]" class="text-emerald-500 font-medium">
                  En línea
                </span>
                <span v-else>Desconectado</span>
              </p>
            </div>

            <!-- Latest recording -->
            <template v-if="latestRecording(member.user_id)">
              <div class="w-full border-t border-gray-50 pt-3 flex flex-col gap-1.5">
                <div class="flex items-center justify-between text-[10px] text-gray-400">
                  <span class="flex items-center gap-1">
                    <IconWaveSine :size="11" />
                    Última grabación
                  </span>
                  <span class="flex items-center gap-0.5">
                    <IconClock :size="10" />
                    {{ fmtDate(latestRecording(member.user_id)!.recorded_at!) }}
                  </span>
                </div>
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="font-display text-base font-semibold text-brand-teal">
                      {{ latestRecording(member.user_id)!.note ?? '—' }}
                    </span>
                    <span class="text-xs text-gray-400">
                      {{ latestRecording(member.user_id)!.frequency
                          ? latestRecording(member.user_id)!.frequency + ' Hz'
                          : '' }}
                    </span>
                  </div>
                  <button v-if="latestRecording(member.user_id)!.audio_url"
                          @click="playRecording(latestRecording(member.user_id)!.id, latestRecording(member.user_id)!.audio_url!)"
                          class="relative w-7 h-7 rounded-full flex items-center justify-center
                                 transition-all duration-200"
                          :class="playingId === latestRecording(member.user_id)!.id
                            ? 'bg-brand-mint/20 hover:bg-brand-mint/30'
                            : 'bg-brand-mint/10 hover:bg-brand-mint/20'">
                    <span v-if="playingId === latestRecording(member.user_id)!.id"
                          class="absolute inset-0 rounded-full bg-brand-mint/20 animate-ping"></span>
                    <IconLoader2 v-if="loadingId === latestRecording(member.user_id)!.id"
                                 :size="13" class="text-brand-teal animate-spin relative z-10" />
                    <IconPlayerPause v-else-if="playingId === latestRecording(member.user_id)!.id"
                                     :size="13" class="text-brand-teal relative z-10" />
                    <IconPlayerPlay v-else :size="13" class="text-brand-teal relative z-10" />
                  </button>
                </div>
                <!-- Notes chips -->
                <div class="flex flex-wrap gap-1">
                  <span v-for="n in (latestRecording(member.user_id)!.notes_detected ?? []).slice(0, 4)"
                        :key="n"
                        class="text-[9px] bg-emerald-50 text-brand-teal border border-brand-mint/20
                               px-1.5 py-0.5 rounded font-medium">
                    {{ n }}
                  </span>
                </div>
              </div>
            </template>
            <template v-else>
              <div class="w-full border-t border-gray-50 pt-3 text-center">
                <p class="text-[10px] text-gray-300">Sin grabaciones aún</p>
              </div>
            </template>

          </div>
        </div>
      </template>

    </div>
  </div>
</template>
