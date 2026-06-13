import { ref, onUnmounted } from 'vue'
import { PitchDetector } from 'pitchy'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'

const FRAGMENT_SECONDS  = 15
const CLARITY_THRESHOLD = 0.88
const MIN_FREQ          = 60
const MAX_FREQ          = 1400

const NOTE_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si']

function freqToNote(freq: number): { note: string; octave: number } {
  const midiNum = Math.round(12 * Math.log2(freq / 440) + 69)
  const octave  = Math.floor(midiNum / 12) - 1
  const note    = NOTE_NAMES[((midiNum % 12) + 12) % 12]
  return { note, octave }
}

export function useVocalAnalysis(canvasRef: { value: HTMLCanvasElement | null }) {
  const auth = useAuthStore()

  const isRecording       = ref(false)
  const currentNote       = ref('—')
  const currentOctave     = ref(0)
  const currentFreq       = ref(0)
  const fragmentTime      = ref(0)
  const saving            = ref(false)
  const error             = ref<string | null>(null)
  const lastRecordingPath = ref<string | null>(null)

  const sessionNotes = ref(
    ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'].map(n => ({ note: n, on: false }))
  )

  let audioCtx:    AudioContext   | null = null
  let analyser:    AnalyserNode   | null = null
  let stream:      MediaStream    | null = null
  let mediaRec:    MediaRecorder  | null = null
  let detector:    PitchDetector<Float32Array> | null = null
  let pitchBuf:    Float32Array<ArrayBuffer> | null = null
  let waveBuf:     Uint8Array<ArrayBuffer>   | null = null
  let rafId:       number | null = null
  let fragmentTick: ReturnType<typeof setInterval> | null = null
  let fragmentDetected: { note: string; freq: number }[] = []
  let audioChunks:  Blob[] = []

  // ── Waveform canvas ──────────────────────────────────────────────────────
  function drawWaveform() {
    const canvas = canvasRef.value
    if (!canvas || !analyser || !waveBuf) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    analyser.getByteTimeDomainData(waveBuf)

    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)
    ctx.beginPath()
    ctx.strokeStyle = '#5A7B74'
    ctx.lineWidth   = 2
    ctx.lineJoin    = 'round'

    const sliceW = W / waveBuf.length
    let x = 0
    for (let i = 0; i < waveBuf.length; i++) {
      const v = waveBuf[i] / 128.0
      const y = (v * H) / 2
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
      x += sliceW
    }
    ctx.stroke()
  }

  // ── Pitch analysis loop ──────────────────────────────────────────────────
  function analyze() {
    if (!analyser || !pitchBuf || !detector || !audioCtx) return

    analyser.getFloatTimeDomainData(pitchBuf)
    drawWaveform()

    const [pitch, clarity] = detector.findPitch(pitchBuf, audioCtx.sampleRate)

    if (clarity >= CLARITY_THRESHOLD && pitch >= MIN_FREQ && pitch <= MAX_FREQ) {
      const { note, octave } = freqToNote(pitch)
      currentNote.value   = note
      currentOctave.value = octave
      currentFreq.value   = Math.round(pitch * 10) / 10
      fragmentDetected.push({ note, freq: pitch })

      const baseNote = note.replace('#', '')
      sessionNotes.value = sessionNotes.value.map(n => ({
        ...n,
        on: n.on || n.note === baseNote || n.note === note,
      }))
    }

    rafId = requestAnimationFrame(analyze)
  }

  // ── Upload audio blob — returns storage path (not URL) ──────────────────
  async function uploadAudio(blob: Blob): Promise<string | null> {
    if (!auth.user || !supabase) return null
    const ext  = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'mp4' : 'webm'
    const path = `${auth.user.id}/${Date.now()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('audio-recordings')
      .upload(path, blob, { contentType: blob.type, upsert: false })

    if (uploadError) return null
    return path  // store path, not public URL
  }

  // ── Save metadata + audio URL to recordings table ───────────────────────
  async function saveRecording(audioUrl: string | null) {
    if (!auth.user || fragmentDetected.length === 0) return
    saving.value = true

    const noteCount: Record<string, number> = {}
    fragmentDetected.forEach(({ note }) => {
      noteCount[note] = (noteCount[note] || 0) + 1
    })

    const dominantNote = Object.entries(noteCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
    const avgFreq      = fragmentDetected.reduce((s, n) => s + n.freq, 0) / fragmentDetected.length

    await supabase?.from('recordings').insert({
      user_id:          auth.user.id,
      note:             dominantNote,
      frequency:        Math.round(avgFreq * 10) / 10,
      notes_detected:   Object.keys(noteCount),
      duration_seconds: fragmentTime.value || FRAGMENT_SECONDS,
      audio_url:        audioUrl,
    })

    saving.value = false
  }

  // ── Public API ───────────────────────────────────────────────────────────
  async function startRecording() {
    error.value = null
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
    } catch {
      error.value = 'No se pudo acceder al micrófono. Verifica los permisos.'
      return
    }

    // Audio context for pitch analysis
    audioCtx = new AudioContext()
    analyser = audioCtx.createAnalyser()
    analyser.fftSize             = 2048
    analyser.smoothingTimeConstant = 0.4

    const source = audioCtx.createMediaStreamSource(stream)
    source.connect(analyser)

    const size = analyser.fftSize
    pitchBuf   = new Float32Array(size) as Float32Array<ArrayBuffer>
    waveBuf    = new Uint8Array(size)   as Uint8Array<ArrayBuffer>
    detector   = PitchDetector.forFloat32Array(size)

    // MediaRecorder for audio capture
    audioChunks = []
    const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
                   : MediaRecorder.isTypeSupported('audio/ogg')  ? 'audio/ogg'
                   : 'audio/mp4'
    mediaRec = new MediaRecorder(stream, { mimeType })
    mediaRec.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data) }
    mediaRec.start(1000) // collect chunks every 1s

    isRecording.value       = true
    fragmentTime.value      = 0
    lastRecordingPath.value = null
    fragmentDetected        = []
    sessionNotes.value      = sessionNotes.value.map(n => ({ ...n, on: false }))

    fragmentTick = setInterval(async () => {
      fragmentTime.value++
      if (fragmentTime.value >= FRAGMENT_SECONDS) {
        await stopRecording()
      }
    }, 1000)

    rafId = requestAnimationFrame(analyze)
  }

  async function stopRecording() {
    if (!isRecording.value) return
    isRecording.value = false

    if (fragmentTick) { clearInterval(fragmentTick); fragmentTick = null }
    if (rafId)        { cancelAnimationFrame(rafId); rafId = null }

    // Stop MediaRecorder and wait for final chunk
    const audioUrl = await new Promise<string | null>(resolve => {
      if (!mediaRec || mediaRec.state === 'inactive') {
        resolve(null)
        return
      }
      mediaRec.onstop = async () => {
        const blob = new Blob(audioChunks, { type: mediaRec!.mimeType })
        resolve(await uploadAudio(blob))
      }
      mediaRec.stop()
    })

    lastRecordingPath.value = audioUrl
    await saveRecording(audioUrl)

    stream?.getTracks().forEach(t => t.stop())
    audioCtx?.close()

    stream    = null
    audioCtx  = null
    analyser  = null
    mediaRec  = null
    detector  = null
    pitchBuf  = null
    waveBuf   = null
    audioChunks = []

    currentNote.value  = '—'
    currentFreq.value  = 0
    fragmentTime.value = 0
  }

  onUnmounted(() => { stopRecording() })

  return {
    isRecording,
    currentNote,
    currentOctave,
    currentFreq,
    fragmentTime,
    saving,
    error,
    sessionNotes,
    FRAGMENT_SECONDS,
    lastRecordingPath,
    startRecording,
    stopRecording,
  }
}
