import { ref, onUnmounted } from 'vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'

export type StudentPresence = {
  userId: string
  displayName: string
  avatarUrl: string | null
  isRecording: boolean
  role: 'student' | 'instructor'
}

export function useClassPresence() {
  const auth = useAuthStore()
  const channels: RealtimeChannel[] = []

  // classId → list of present users
  const presenceByClass = ref<Record<string, StudentPresence[]>>({})

  function isLive(classId: string) {
    return (presenceByClass.value[classId] ?? []).some(p => p.role === 'instructor')
  }

  async function joinClassChannels(classIds: string[], role: 'student' | 'instructor' = 'student') {
    if (!supabase || !auth.user || classIds.length === 0) return

    for (const classId of classIds) {
      const ch = supabase.channel(`classroom:${classId}`, {
        config: { presence: { key: auth.user.id } },
      })

      ch.on('presence', { event: 'sync' }, () => {
        const state = ch.presenceState<StudentPresence>()
        presenceByClass.value = {
          ...presenceByClass.value,
          [classId]: Object.values(state).flat(),
        }
      })

      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await ch.track({
            userId:      auth.user!.id,
            displayName: auth.displayName,
            avatarUrl:   auth.avatarUrl,
            isRecording: false,
            role,
          } satisfies StudentPresence)
        }
      })
      channels.push(ch)
    }
  }

  async function updateRecordingState(isRecording: boolean) {
    if (!auth.user) return
    for (const ch of channels) {
      await ch.track({
        userId:      auth.user.id,
        displayName: auth.displayName,
        avatarUrl:   auth.avatarUrl,
        isRecording,
        role:        'student',
      } satisfies StudentPresence)
    }
  }

  function leaveAll() {
    if (!supabase) return
    for (const ch of channels) supabase.removeChannel(ch)
    channels.length = 0
    presenceByClass.value = {}
  }

  onUnmounted(leaveAll)

  return { joinClassChannels, updateRecordingState, leaveAll, presenceByClass, isLive }
}
