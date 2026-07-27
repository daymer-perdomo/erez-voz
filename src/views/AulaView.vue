<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useRoute, useRouter } from 'vue-router'
import {
  IconLayoutDashboard, IconWaveSine, IconCalendarEvent,
  IconBooks, IconFileMusic, IconChartLine, IconSettings,
  IconMicrophone, IconFlame, IconCircleCheck, IconClock,
  IconBrandGoogle, IconUsers, IconExternalLink, IconMusic,
  IconPlayerStop, IconPlayerPlay, IconPlayerPause, IconLogout, IconArrowRight, IconArrowLeft,
  IconLock, IconLoader2, IconCamera, IconDeviceFloppy,
  IconKey, IconEye, IconEyeOff, IconCreditCard, IconDoor,
  IconMenu2, IconX, IconHome, IconAlertTriangle, IconUser,
} from '@tabler/icons-vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useCoursesStore } from '@/stores/courses'
import { useVocalAnalysis } from '@/composables/useVocalAnalysis'
import { useClassPresence } from '@/composables/useClassPresence'
import { optimizeImage } from '@/composables/useImageOptimizer'
import { supabase } from '@/lib/supabase'
import ScheduleCalendar from '@/components/ui/ScheduleCalendar.vue'
import type { Database } from '@/types/database'

const auth        = useAuthStore()
const subs        = useSubscriptionsStore()
const courseStore = useCoursesStore()
const router      = useRouter()
const route       = useRoute()

// Only evaluate gate after first subscriptions fetch completes
const subsInitialized = ref(false)
// Un estudiante que solo compró una clase personalizada (sin suscripción a ningún curso)
// también debe poder entrar al aula — de lo contrario quedaría bloqueado en la pantalla de
// "Acceso restringido" justo después de pagar.
const gated = computed(() =>
  subsInitialized.value && !subs.loading &&
  subs.active.length === 0 && paidCustomClasses.value.length === 0,
)

// ── Real data ────────────────────────────────────────────────────────────
type Course = typeof courseStore.courses[number]
const myCourses = computed(() =>
  subs.active
    .map(s => courseStore.courses.find(c => c.id === s.course_id))
    .filter((c): c is Course => !!c)
)

const firstCourseTitle = computed(() => myCourses.value[0]?.title ?? null)

const navMenuOpen  = ref(false)
const drawerOpen   = ref(false)
function toggleNavMenu()  { navMenuOpen.value  = !navMenuOpen.value }
function closeNavMenu()   { navMenuOpen.value  = false }
function toggleDrawer()   { drawerOpen.value   = !drawerOpen.value }
function closeDrawer()    { drawerOpen.value   = false }

async function signOut() {
  closeNavMenu()
  await auth.signOut()
  subs.clear()
  router.push('/')
}

// ── Settings state ───────────────────────────────────────────────────────
const settingsName      = ref('')
const settingsSaving    = ref(false)
const settingsMsg       = ref<{ text: string; ok: boolean } | null>(null)
const newPassword       = ref('')
const confirmPassword   = ref('')
const showPassword      = ref(false)
const passwordSaving    = ref(false)
const passwordMsg       = ref<{ text: string; ok: boolean } | null>(null)
const avatarInputRef    = ref<HTMLInputElement | null>(null)
const avatarUploading   = ref(false)

function initSettings() {
  settingsName.value    = auth.fullName ?? auth.displayName
  settingsMsg.value     = null
  passwordMsg.value     = null
  newPassword.value     = ''
  confirmPassword.value = ''
}

async function saveProfile() {
  if (!settingsName.value.trim()) return
  settingsSaving.value = true
  settingsMsg.value    = null
  const { error } = await auth.updateProfile({ full_name: settingsName.value.trim() })
  settingsSaving.value = false
  settingsMsg.value = error
    ? { text: error, ok: false }
    : { text: 'Perfil actualizado', ok: true }
}

async function savePassword() {
  if (newPassword.value.length < 6) {
    passwordMsg.value = { text: 'Mínimo 6 caracteres', ok: false }; return
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordMsg.value = { text: 'Las contraseñas no coinciden', ok: false }; return
  }
  passwordSaving.value = true
  passwordMsg.value    = null
  const { error } = await auth.updatePassword(newPassword.value)
  passwordSaving.value = false
  if (error) {
    passwordMsg.value = { text: error, ok: false }
  } else {
    passwordMsg.value     = { text: 'Contraseña actualizada', ok: true }
    newPassword.value     = ''
    confirmPassword.value = ''
  }
}

async function onAvatarChange(e: Event) {
  const raw = (e.target as HTMLInputElement).files?.[0]
  if (!raw) return
  avatarUploading.value = true
  const file = await optimizeImage(raw, { maxWidth: 400, maxHeight: 400, quality: 0.85 })
  const { url, error } = await auth.uploadAvatar(file)
  if (url) await auth.updateProfile({ avatar_url: url })
  avatarUploading.value = false
  settingsMsg.value = error ? { text: error, ok: false } : { text: 'Foto actualizada', ok: true }
}

// ── Class presence (student broadcasts recording state) ──────────────────
const { joinClassChannels, updateRecordingState, isLive, presenceByClass } = useClassPresence()

// ── Group classes ────────────────────────────────────────────────────────
type MyGroupClass = { id: string; title: string; slug: string; description: string | null }
const myGroupClasses = ref<MyGroupClass[]>([])

type StudentInstallment = { installment_number: number; due_date: string; amount_in_cents: number; status: string }
type StudentPlanInfo = {
  total: number; paid: number; nextDue: StudentInstallment | null; hasIssue: boolean
  installments: StudentInstallment[]
}

const paymentPlans = ref<Record<string, StudentPlanInfo>>({})

async function loadPaymentPlans() {
  if (!supabase || subs.active.length === 0) return
  const { data } = await supabase
    .from('payment_plans')
    .select('subscription_id, installments_count, installments(installment_number, due_date, amount_in_cents, status)')
    .in('subscription_id', subs.active.map(s => s.id))

  const map: Record<string, StudentPlanInfo> = {}
  for (const plan of (data ?? []) as any[]) {
    const installments = (plan.installments ?? []) as StudentInstallment[]
    const pending = installments
      .filter(i => i.status === 'pending' || i.status === 'failed')
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
    map[plan.subscription_id as string] = {
      total:    plan.installments_count as number,
      paid:     installments.filter(i => i.status === 'paid').length,
      nextDue:  pending[0] ?? null,
      hasIssue: installments.some(i => i.status === 'failed' || i.status === 'overdue'),
      installments: [...installments].sort((a, b) => a.installment_number - b.installment_number),
    }
  }
  paymentPlans.value = map
}

function fmtDueDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ── Mis pagos: historial de compras (cursos + materiales) ──────────────────
type StudentTransaction = { id: string; kind: 'course' | 'material'; title: string; amount: number; status: string; date: string }

const studentTransactions        = ref<StudentTransaction[]>([])
const studentTransactionsLoading = ref(false)

const TX_STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente', active: 'Activa', completed: 'Completada',
  expired: 'Vencida', cancelled: 'Cancelada', declined: 'Rechazada',
  error: 'Error', defaulted: 'En mora', refunded: 'Reembolsada',
}
const TX_STATUS_COLOR: Record<string, string> = {
  pending:   'bg-gray-50 text-gray-500 border-gray-200',
  active:    'bg-emerald-50 text-brand-teal border-brand-mint/40',
  completed: 'bg-emerald-50 text-brand-teal border-brand-mint/40',
  expired:   'bg-gray-50 text-gray-400 border-gray-200',
  cancelled: 'bg-gray-50 text-gray-400 border-gray-200',
  declined:  'bg-red-50 text-red-500 border-red-200',
  error:     'bg-red-50 text-red-500 border-red-200',
  defaulted: 'bg-red-50 text-red-500 border-red-200',
  refunded:  'bg-amber-50 text-amber-600 border-amber-200',
}

// Los materiales usan la paleta cálida de Tienda; los cursos siguen con la fría de TX_STATUS_COLOR.
function txStatusColor(t: { kind: string; status: string }) {
  if (t.kind !== 'course' && (t.status === 'active' || t.status === 'completed')) {
    return 'bg-brand-salmon-soft/40 text-brand-wine border-brand-salmon/40'
  }
  return TX_STATUS_COLOR[t.status] ?? 'bg-gray-50 text-gray-400 border-gray-200'
}

const pendingInstallments = computed(() =>
  Object.values(paymentPlans.value)
    .flatMap(p => p.installments.filter(i => i.status === 'pending' || i.status === 'failed'))
    .sort((a, b) => a.due_date.localeCompare(b.due_date)),
)

async function loadStudentTransactions(userId: string) {
  if (!supabase) return
  studentTransactionsLoading.value = true
  const [subsRes, materialsRes] = await Promise.all([
    supabase.from('subscriptions')
      .select('id, status, starts_at, courses(title, price)')
      .eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('material_purchases')
      .select('id, status, purchased_at, materials(title, price)')
      .eq('user_id', userId).order('purchased_at', { ascending: false }),
  ])

  const courseTx: StudentTransaction[] = ((subsRes.data ?? []) as any[]).map(s => ({
    id: s.id, kind: 'course' as const,
    title: s.courses?.title ?? '—', amount: s.courses?.price ?? 0,
    status: s.status, date: s.starts_at,
  }))
  const materialTx: StudentTransaction[] = ((materialsRes.data ?? []) as any[]).map(m => ({
    id: m.id, kind: 'material' as const,
    title: m.materials?.title ?? '—', amount: m.materials?.price ?? 0,
    status: m.status, date: m.purchased_at,
  }))

  studentTransactions.value = [...courseTx, ...materialTx].sort((a, b) => b.date.localeCompare(a.date))
  studentTransactionsLoading.value = false
}

async function loadData(userId: string) {
  await Promise.all([
    subs.fetchSubscriptions(userId),
    courseStore.fetchCourses(),
    loadCustomClasses(),
  ])
  subsInitialized.value = true
  await loadCourseSchedules()
  await loadPaymentPlans()
  await loadStudentTransactions(userId)

  if (!supabase) return

  // Fetch group class memberships
  const { data: memberships } = await supabase
    .from('group_class_members')
    .select('class_id')
    .eq('user_id', userId)

  const classIds = (memberships ?? []).map((m: { class_id: string }) => m.class_id)

  if (classIds.length > 0) {
    const { data: classes } = await supabase
      .from('group_classes')
      .select('id, title, slug, description')
      .in('id', classIds)
      .eq('is_active', true)
    myGroupClasses.value = (classes ?? []) as MyGroupClass[]
    await joinClassChannels(classIds)
  }
}

onMounted(async () => {
  if (auth.user) {
    await loadData(auth.user.id)
  }
})

// Safety net: if session arrives after mount (page reload timing)
watch(() => auth.user, async (user) => {
  if (user && !subsInitialized.value) {
    await loadData(user.id)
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

const audioLoadingId = ref<string | null>(null)
const audioPlayingId = ref<string | null>(null)
let activeAudio: HTMLAudioElement | null = null

async function playAudio(id: string, pathOrUrl: string) {
  if (!supabase) return

  if (audioPlayingId.value === id && activeAudio) {
    activeAudio.pause()
    return
  }

  if (activeAudio) { activeAudio.pause(); activeAudio = null; audioPlayingId.value = null }

  audioLoadingId.value = id
  const path = pathOrUrl.includes('/audio-recordings/')
    ? pathOrUrl.split('/audio-recordings/')[1]
    : pathOrUrl
  const { data, error } = await supabase.storage.from('audio-recordings').createSignedUrl(path, 3600)
  audioLoadingId.value = null
  if (error || !data?.signedUrl) return

  const audio = new Audio(data.signedUrl)
  activeAudio = audio
  audio.onplay   = () => { audioPlayingId.value = id }
  audio.onpause  = () => { audioPlayingId.value = null }
  audio.onended  = () => { audioPlayingId.value = null; activeAudio = null }
  audio.play()
}

// ── Group class detail (student view) ────────────────────────────────────
type ClassMember = {
  user_id: string
  full_name: string | null
  avatar_url: string | null
}

const selectedGroupClass  = ref<MyGroupClass | null>(null)
const classMembers        = ref<ClassMember[]>([])
const classMembersLoading = ref(false)

async function openGroupClass(gc: MyGroupClass) {
  selectedGroupClass.value = gc
  activeSection.value      = 'groupclass'
  classMembersLoading.value = true
  if (supabase) {
    const { data: memberRows } = await supabase
      .from('group_class_members')
      .select('user_id')
      .eq('class_id', gc.id)
    const ids = (memberRows ?? []).map((m: { user_id: string }) => m.user_id)
    if (ids.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', ids)
      classMembers.value = (profiles ?? []).map(p => ({
        user_id:    p.id,
        full_name:  p.full_name,
        avatar_url: p.avatar_url,
      }))
    } else {
      classMembers.value = []
    }
  }
  classMembersLoading.value = false
}

// ── Sidebar ──────────────────────────────────────────────────────────────
// Al volver del checkout de una clase personalizada aprobada, CustomClassCheckoutView.vue
// redirige acá con ?tab=custom-classes para abrir directamente esa pestaña.
const activeSection = ref(route.query.tab === 'custom-classes' ? 'custom-classes' : 'dashboard')
type NavObj  = { id: string; label: string; icon: unknown }
type NavItem = NavObj | string | null

function navId(item: NavItem)   { return (item as NavObj).id }
function navLabel(item: NavItem){ return (item as NavObj).label }
function navIcon(item: NavItem) { return (item as NavObj).icon }
const nav: NavItem[] = [
  'Principal',
  { id: 'dashboard',  label: 'Inicio',           icon: IconLayoutDashboard },
  { id: 'sessions',   label: 'Mis sesiones',      icon: IconCalendarEvent },
  { id: 'custom-classes', label: 'Mis clases',    icon: IconUser },
  { id: 'courses',    label: 'Mis cursos',         icon: IconBooks },
  'Vocal',
  { id: 'analysis',   label: 'Análisis vocal',    icon: IconWaveSine },
  { id: 'recordings', label: 'Grabaciones',        icon: IconFileMusic },
  { id: 'progress',   label: 'Mi progreso',        icon: IconChartLine },
  'Cuenta',
  { id: 'payments',   label: 'Mis pagos',          icon: IconCreditCard },
  { id: 'settings',   label: 'Configuración',      icon: IconSettings },
]

watch(activeSection, v => {
  if (v === 'settings') initSettings()
  if (v === 'recordings') fetchRecordings()
  if (v === 'sessions') loadSessions()
})
watch(isRecording, v => {
  if (!v && activeSection.value === 'recordings') fetchRecordings()
  updateRecordingState(v)
})

// ── Sessions ─────────────────────────────────────────────────────────────
type SessionRow = {
  id: string
  starts_at: string
  ends_at: string | null
  meet_link: string | null
  platform: string
  courses: { title: string } | null
}

const sessions        = ref<SessionRow[]>([])
const sessionsLoading = ref(false)

const platformLabel: Record<string, string> = {
  meet:  'Google Meet',
  zoom:  'Zoom',
  teams: 'Microsoft Teams',
}

async function loadSessions() {
  if (!auth.user || !supabase) return
  sessionsLoading.value = true
  // Get the user's active course IDs
  const courseIds = subs.active.map((s: { course_id: string }) => s.course_id).filter(Boolean)
  if (courseIds.length === 0) {
    sessions.value = []
    sessionsLoading.value = false
    return
  }
  const { data } = await supabase
    .from('sessions')
    .select('id, starts_at, ends_at, meet_link, platform, courses(title)')
    .in('course_id', courseIds)
    .order('starts_at', { ascending: true })
  sessions.value = (data ?? []) as unknown as SessionRow[]
  sessionsLoading.value = false
}

function fmtSessionDate(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    weekday: 'short', day: '2-digit', month: 'short',
    hour: '2-digit', minute: '2-digit',
  })
}

function sessionDay(iso: string) {
  return new Date(iso).toLocaleString('es-CO', { day: '2-digit' })
}

function sessionMonth(iso: string) {
  return new Date(iso).toLocaleString('es-CO', { month: 'short' })
}

function sessionTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
}

const upcomingSessions = computed(() =>
  sessions.value.filter(s => new Date(s.starts_at) >= new Date())
)
const pastSessions = computed(() =>
  sessions.value.filter(s => new Date(s.starts_at) < new Date())
)

// ── Clases personalizadas ─────────────────────────────────────────────────
// A diferencia de "Mis sesiones" (ligadas a una suscripción de curso), estas son clases
// puntuales que un admin creó y precificó para este estudiante en particular — RLS ya
// restringe custom_classes a las filas donde student_id = auth.uid(), así que esta consulta
// nunca puede traer la clase personalizada de otra persona.
type CustomClassRow = {
  id: string; title: string; description: string | null
  meet_link: string | null; status: string
  custom_class_schedules: { class_date: string; start_time: string; end_time: string }[]
}

const customClasses        = ref<CustomClassRow[]>([])
const customClassesLoading = ref(false)
// Se usa tanto para el gate de acceso al aula como para la lista visible — solo las pagadas
// cuentan como "acceso"; una pendiente todavía no le da derecho a nada.
const paidCustomClasses = computed(() => customClasses.value.filter(c => c.status === 'paid'))

async function loadCustomClasses() {
  if (!auth.user || !supabase) return
  customClassesLoading.value = true
  const { data } = await supabase
    .from('custom_classes')
    .select('id, title, description, meet_link, status, custom_class_schedules(class_date, start_time, end_time)')
    .eq('student_id', auth.user.id)
    .order('created_at', { ascending: false })
  customClasses.value = (data ?? []) as unknown as CustomClassRow[]
  customClassesLoading.value = false
}

function fmtCustomClassSchedule(s: { class_date: string; start_time: string; end_time: string }) {
  const [y, m, d] = s.class_date.split('-').map(Number)
  const date = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = (t: string) => {
    const [h, min] = t.split(':').map(Number)
    return new Date(2000, 0, 1, h, min).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
  }
  return `${date} · ${time(s.start_time)} – ${time(s.end_time)}`
}

// ── Course schedules (calendar assigned by the admin per course) ─────────
type CourseSchedule = Database['public']['Tables']['course_schedules']['Row'] & {
  courses: { title: string } | null
}

const courseSchedules        = ref<CourseSchedule[]>([])
const courseSchedulesLoading = ref(false)
const expandedScheduleCourse = ref<string | null>(null)

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function loadCourseSchedules() {
  if (!auth.user || !supabase) return
  courseSchedulesLoading.value = true
  const courseIds = subs.active.map((s: { course_id: string }) => s.course_id).filter(Boolean)
  if (courseIds.length === 0) {
    courseSchedules.value        = []
    courseSchedulesLoading.value = false
    return
  }
  const { data } = await supabase
    .from('course_schedules')
    .select('*, courses(title)')
    .in('course_id', courseIds)
    .order('class_date', { ascending: true })
  courseSchedules.value        = (data ?? []) as unknown as CourseSchedule[]
  courseSchedulesLoading.value = false
}

const upcomingCourseSchedules = computed(() =>
  courseSchedules.value.filter(s => s.class_date >= todayISO())
)

function schedulesForCourse(courseId: string) {
  return courseSchedules.value
    .filter(s => s.course_id === courseId)
    .map(s => ({ class_date: s.class_date, start_time: s.start_time, end_time: s.end_time }))
}

function toggleCourseSchedule(courseId: string) {
  expandedScheduleCourse.value = expandedScheduleCourse.value === courseId ? null : courseId
}

function fmtScheduleTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
}

function scheduleDay(iso: string) {
  const [, , d] = iso.split('-').map(Number)
  return String(d).padStart(2, '0')
}

function scheduleMonth(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { month: 'short' })
}

// Unified "what's next": the nearest of either a real Meet session or a
// scheduled class date, whichever comes first — so the dashboard always
// reflects the truth even before an admin has created a Meet-linked session.
const nextClassInfo = computed(() => {
  const sessionCandidate = upcomingSessions.value[0]
    ? {
        kind: 'session' as const,
        date: new Date(upcomingSessions.value[0].starts_at),
        title: upcomingSessions.value[0].courses?.title ?? 'Sesión',
        day: sessionDay(upcomingSessions.value[0].starts_at),
        month: sessionMonth(upcomingSessions.value[0].starts_at),
        time: sessionTime(upcomingSessions.value[0].starts_at),
        platform: platformLabel[upcomingSessions.value[0].platform] ?? upcomingSessions.value[0].platform,
      }
    : null

  const s = upcomingCourseSchedules.value[0]
  const scheduleCandidate = s
    ? {
        kind: 'schedule' as const,
        date: new Date(`${s.class_date}T${s.start_time}`),
        title: s.courses?.title ?? 'Clase',
        day: scheduleDay(s.class_date),
        month: scheduleMonth(s.class_date),
        time: fmtScheduleTime(s.start_time),
        platform: null as string | null,
      }
    : null

  if (sessionCandidate && scheduleCandidate) {
    return sessionCandidate.date <= scheduleCandidate.date ? sessionCandidate : scheduleCandidate
  }
  return sessionCandidate ?? scheduleCandidate
})

const liveClasses = computed(() => myGroupClasses.value.filter(gc => isLive(gc.id)))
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
    <div v-else class="min-h-screen flex flex-col bg-gray-50">

      <!-- ── TOP NAVBAR ──────────────────────────────────────────────────── -->
      <header class="sticky top-0 z-40 h-14 bg-white border-b border-gray-100
                     flex items-center justify-between px-4 flex-shrink-0">

        <!-- Left: hamburger (mobile) + logo -->
        <div class="flex items-center gap-2">
          <button @click="toggleDrawer"
                  class="md:hidden w-8 h-8 flex items-center justify-center rounded-lg
                         text-gray-500 hover:bg-gray-100 transition-colors">
            <IconX v-if="drawerOpen" :size="20" />
            <IconMenu2 v-else :size="20" />
          </button>
          <AppLogo :height="26" />
        </div>

        <!-- Avatar dropdown -->
        <div class="relative">
          <button @click="toggleNavMenu"
                  class="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
            <span class="hidden sm:block text-sm font-medium text-gray-800">
              {{ auth.displayName || 'Estudiante' }}
            </span>
            <div class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                        flex items-center justify-center text-white text-xs font-bold
                        ring-2 ring-white hover:ring-brand-mint/40 transition-all overflow-hidden">
              <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
              <span v-else>{{ auth.avatarInitial }}</span>
            </div>
          </button>

          <div v-if="navMenuOpen" class="fixed inset-0 z-40" @click="closeNavMenu" />
          <Transition name="fade-down">
            <div v-if="navMenuOpen"
                 class="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl shadow-lg
                        border border-gray-100 py-1.5 z-50">
              <div class="px-4 py-2.5 border-b border-gray-50">
                <div class="text-sm font-medium text-gray-900 truncate">{{ auth.displayName }}</div>
                <div class="text-xs text-gray-400 truncate">{{ auth.user?.email }}</div>
              </div>
              <button @click="() => { closeNavMenu(); router.push('/') }"
                      class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700
                             hover:bg-gray-50 transition-colors">
                <IconHome :size="15" class="text-gray-400" /> Ir al inicio
              </button>
              <button @click="() => { closeNavMenu(); activeSection = 'settings' }"
                      class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700
                             hover:bg-gray-50 transition-colors">
                <IconSettings :size="15" class="text-gray-400" /> Configuración
              </button>
              <button @click="signOut"
                      class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500
                             hover:bg-red-50 transition-colors">
                <IconLogout :size="15" /> Cerrar sesión
              </button>
            </div>
          </Transition>
        </div>
      </header>

      <!-- Mobile drawer overlay -->
      <Transition name="fade">
        <div v-if="drawerOpen" class="md:hidden fixed inset-0 z-30 bg-black/20" @click="closeDrawer" />
      </Transition>

      <!-- Mobile drawer -->
      <Transition name="slide-left">
        <div v-if="drawerOpen"
             class="md:hidden fixed left-0 top-14 bottom-0 z-40 w-64 bg-white border-r border-gray-100
                    overflow-y-auto py-4 px-2 shadow-xl">
          <!-- User info -->
          <div class="flex items-center gap-3 px-3 pb-3 mb-1 border-b border-gray-100">
            <div class="w-9 h-9 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                        flex items-center justify-center text-white text-xs font-bold overflow-hidden shrink-0">
              <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
              <span v-else>{{ auth.avatarInitial }}</span>
            </div>
            <div class="min-w-0">
              <div class="text-sm font-medium text-gray-900 truncate">{{ auth.displayName }}</div>
              <div class="text-xs text-gray-400 truncate">{{ auth.user?.email }}</div>
            </div>
          </div>

          <!-- Nav items -->
          <template v-for="(item, i) in nav" :key="i">
            <div v-if="typeof item === 'string'"
                 class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300
                        px-3 pb-1.5 mt-4 first:mt-1">
              {{ item }}
            </div>
            <div v-else-if="item === null" class="h-px bg-gray-100 my-2 mx-2" />
            <button v-else
              class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
              :class="activeSection === navId(item)
                ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
              @click="() => { activeSection = navId(item); closeDrawer() }">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
                   :class="activeSection === navId(item) ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
                <component :is="navIcon(item)" :size="15"
                           :class="activeSection === navId(item) ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
              </div>
              {{ navLabel(item) }}
            </button>
          </template>

          <!-- Ir al inicio -->
          <div class="h-px bg-gray-100 my-2 mx-2" />
          <button @click="() => { closeDrawer(); router.push('/') }"
                  class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-500
                         hover:bg-gray-50 hover:text-gray-800 transition-colors w-full text-left">
            <div class="w-7 h-7 rounded-lg flex items-center justify-center bg-gray-50">
              <IconHome :size="15" class="text-gray-400" />
            </div>
            Ir al inicio
          </button>
          <button @click="signOut"
                  class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-500
                         hover:bg-red-50 transition-colors w-full text-left mt-1">
            <div class="w-7 h-7 rounded-lg flex items-center justify-center bg-red-50">
              <IconLogout :size="15" class="text-red-400" />
            </div>
            Cerrar sesión
          </button>
        </div>
      </Transition>

      <div class="flex flex-1">

        <!-- ── SIDEBAR ────────────────────────────────────────────────── -->
        <aside class="w-56 flex-shrink-0 hidden md:flex flex-col bg-white border-r border-gray-100
                      sticky top-14 h-[calc(100vh-56px)] overflow-y-auto py-4 px-2">
          <template v-for="(item, i) in nav" :key="i">
            <!-- Section label -->
            <div v-if="typeof item === 'string'"
                 class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300
                        px-3 pb-1.5 mt-4 first:mt-1">
              {{ item }}
            </div>
            <div v-else-if="item === null" class="h-px bg-gray-100 my-2 mx-2" />
            <button
              v-else
              class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm
                     transition-all duration-150 text-left w-full group"
              :class="activeSection === navId(item)
                ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
              @click="activeSection = navId(item)"
            >
              <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
                   :class="activeSection === navId(item)
                     ? 'bg-emerald-100'
                     : 'group-hover:bg-gray-100'">
                <component :is="navIcon(item)" :size="15"
                           :class="activeSection === navId(item)
                             ? 'text-brand-teal'
                             : 'text-gray-300 group-hover:text-gray-500'" />
              </div>
              {{ navLabel(item) }}
            </button>
          </template>

          <!-- Bottom user card -->
          <div class="mt-auto pt-3 mx-1 border-t border-gray-100">
            <div class="flex items-center gap-2.5 px-2 py-2 rounded-xl">
              <div class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                          flex items-center justify-center flex-shrink-0 text-white text-[11px] font-bold">
                {{ auth.avatarInitial }}
              </div>
              <div class="min-w-0">
                <div class="text-xs font-semibold text-gray-900 truncate">{{ auth.displayName }}</div>
                <div class="text-[10px] text-gray-400">Estudiante</div>
              </div>
            </div>
          </div>
        </aside>

        <!-- ── MAIN CONTENT ───────────────────────────────────────────── -->
        <main class="flex-1 flex flex-col gap-4 min-w-0 px-6 py-6">

          <!-- Subscription status pill — always visible -->
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div v-if="subs.loading" class="flex items-center gap-1.5 text-xs text-gray-400">
                <IconLoader2 :size="12" class="animate-spin" /> Verificando...
              </div>
              <div v-else-if="firstCourseTitle"
                   class="flex items-center gap-1.5 text-xs font-medium text-brand-teal
                          bg-emerald-50 border border-brand-mint/30 rounded-full px-2.5 py-1">
                <IconCircleCheck :size="12" />
                {{ firstCourseTitle }}
              </div>
              <div v-else class="text-xs text-gray-400">
                Sin suscripción —
                <RouterLink to="/cursos" class="text-brand-teal hover:underline">ver cursos</RouterLink>
              </div>
            </div>
            <div class="flex items-center gap-1.5 text-xs text-gray-400">
              <IconFlame :size="14" class="text-brand-mint" />
              <span class="font-semibold text-gray-700">{{ subs.active.length }}</span> cursos
            </div>
          </div>

          <!-- ── DASHBOARD ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'dashboard'">

            <!-- Section heading -->
            <div class="flex items-center justify-between">
              <div>
                <h2 class="font-display text-xl font-light text-gray-900">
                  Bienvenida, <strong class="font-semibold">{{ auth.displayName || 'Estudiante' }}</strong>
                </h2>
                <p class="text-xs text-gray-400 mt-0.5">Aquí tienes un resumen de tu actividad.</p>
              </div>
            </div>

            <!-- ── LIVE CLASS ALERT ──────────────────────────────────────── -->
            <template v-for="gc in liveClasses" :key="gc.id">
              <Transition name="fade-down" appear>
                <div class="live-alert relative overflow-hidden rounded-2xl p-px">
                  <!-- Shimmer sweep -->
                  <div class="live-shimmer absolute inset-0 pointer-events-none" />

                  <div class="relative rounded-[calc(1rem-1px)] overflow-hidden
                              bg-gradient-to-br from-red-600 via-rose-500 to-red-700
                              px-5 py-4 flex items-center gap-4">

                    <!-- Radial glow background -->
                    <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.12),transparent_60%)]
                                pointer-events-none" />

                    <!-- Icon with rings -->
                    <div class="relative flex-shrink-0">
                      <span class="animate-ping absolute inset-0 rounded-xl bg-white opacity-25" />
                      <span class="animate-ping absolute inset-0 rounded-xl bg-white opacity-15"
                            style="animation-delay: 0.4s" />
                      <div class="relative w-14 h-14 rounded-xl bg-white/20 border border-white/40
                                  flex items-center justify-center">
                        <IconDoor :size="26" class="text-white drop-shadow" />
                      </div>
                    </div>

                    <!-- Text -->
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2 mb-1.5">
                        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold
                                     tracking-[2px] uppercase text-white/90
                                     bg-white/20 border border-white/30 rounded-full px-2.5 py-0.5">
                          <span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Clase en vivo
                        </span>
                      </div>
                      <p class="text-white font-semibold text-base leading-snug truncate">
                        {{ gc.title }}
                      </p>
                      <p class="text-red-100 text-xs mt-0.5">
                        Tu instructora ya está esperándote — ¡entra ahora!
                      </p>
                    </div>

                    <!-- CTA -->
                    <button @click="openGroupClass(gc)"
                            class="flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl
                                   bg-white text-red-600 font-bold text-sm
                                   hover:scale-105 hover:shadow-xl transition-all duration-150
                                   active:scale-95 shadow-lg shadow-red-900/20">
                      Entrar <IconArrowRight :size="15" />
                    </button>
                  </div>
                </div>
              </Transition>
            </template>

            <!-- Stat cards -->
            <div class="grid grid-cols-3 gap-4">
              <div class="card p-4 flex items-start gap-3.5 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100
                            flex items-center justify-center flex-shrink-0">
                  <IconBooks :size="19" class="text-brand-teal" />
                </div>
                <div>
                  <div class="font-display text-2xl font-semibold text-gray-900 leading-none">
                    {{ subs.loading ? '…' : subs.active.length }}
                  </div>
                  <div class="text-xs text-gray-400 mt-1.5">Cursos activos</div>
                </div>
              </div>
              <div class="card p-4 flex items-start gap-3.5 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-50 to-cyan-100
                            flex items-center justify-center flex-shrink-0">
                  <IconMusic :size="19" class="text-teal-600" />
                </div>
                <div>
                  <div class="font-display text-2xl font-semibold text-gray-900 leading-none">Do–La</div>
                  <div class="text-xs text-gray-400 mt-1.5">Rango vocal</div>
                </div>
              </div>
              <div class="card p-4 flex items-start gap-3.5 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-50 to-gray-100
                            flex items-center justify-center flex-shrink-0">
                  <IconCalendarEvent :size="19" class="text-gray-400" />
                </div>
                <div>
                  <div class="font-display text-2xl font-semibold text-gray-900 leading-none">
                    {{ nextClassInfo ? `${nextClassInfo.day} ${nextClassInfo.month}` : '—' }}
                  </div>
                  <div class="text-xs text-gray-400 mt-1.5">Próxima clase</div>
                </div>
              </div>
            </div>

            <!-- Upcoming class card (real Meet session, or a scheduled class date) -->
            <div v-if="nextClassInfo" class="card px-5 py-4 flex items-center gap-4">
              <div class="bg-emerald-50 border border-brand-mint/30 rounded-xl px-4 py-2.5
                          text-center flex-shrink-0">
                <div class="font-display text-3xl font-light text-gray-900 leading-none">
                  {{ nextClassInfo.day }}
                </div>
                <div class="text-[10px] uppercase tracking-wider text-brand-mint font-semibold mt-0.5">
                  {{ nextClassInfo.month }}
                </div>
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-1">
                  <IconCalendarEvent :size="15" class="text-brand-mint flex-shrink-0" />
                  {{ nextClassInfo.title }}
                </div>
                <div class="flex flex-wrap gap-4 text-xs text-gray-400">
                  <span class="flex items-center gap-1">
                    <IconClock :size="13" />{{ nextClassInfo.time }}
                  </span>
                  <span v-if="nextClassInfo.platform" class="flex items-center gap-1">
                    <IconBrandGoogle :size="13" />{{ nextClassInfo.platform }}
                  </span>
                  <span v-else class="flex items-center gap-1 text-gray-300">
                    Enlace de la clase pendiente de asignar
                  </span>
                </div>
              </div>
              <button @click="activeSection = nextClassInfo.kind === 'session' ? 'sessions' : 'courses'"
                      class="btn-dark text-xs flex-shrink-0">
                <IconExternalLink :size="14" />
                {{ nextClassInfo.kind === 'session' ? 'Ver sesiones' : 'Ver mis cursos' }}
              </button>
            </div>
            <div v-else class="card px-5 py-4 flex items-center gap-4 border-dashed">
              <div class="w-16 h-16 rounded-xl bg-gray-50 flex items-center justify-center flex-shrink-0">
                <IconCalendarEvent :size="22" class="text-gray-300" />
              </div>
              <div class="flex-1 min-w-0">
                <div class="text-sm font-semibold text-gray-900 mb-0.5">Sin clases próximas</div>
                <div class="text-xs text-gray-400">Tu instructora programará clases pronto.</div>
              </div>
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

            <!-- Mis clases grupales preview -->
            <div v-if="myGroupClasses.length > 0" class="card p-5">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-4">
                <IconDoor :size="16" class="text-brand-mint" />
                Mis clases grupales
              </div>
              <div class="flex flex-col gap-2">
                <button
                  v-for="gc in myGroupClasses"
                  :key="gc.id"
                  class="flex items-center gap-3 py-2.5 px-3 rounded-xl border transition-all duration-300 group text-left w-full"
                  :class="isLive(gc.id)
                    ? 'border-red-200 bg-red-50/40 hover:bg-red-50/70'
                    : 'border-gray-100 hover:border-brand-mint/30 hover:bg-emerald-50/30'"
                  @click="openGroupClass(gc)"
                >
                  <!-- Icon / live pulse -->
                  <div class="relative w-8 h-8 flex-shrink-0">
                    <div class="w-8 h-8 rounded-lg flex items-center justify-center"
                         :class="isLive(gc.id) ? 'bg-red-50' : 'bg-emerald-50'">
                      <IconDoor :size="15" :class="isLive(gc.id) ? 'text-red-400' : 'text-brand-teal'" />
                    </div>
                    <span v-if="isLive(gc.id)" class="absolute -top-0.5 -right-0.5 w-3 h-3">
                      <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span class="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                    </span>
                  </div>

                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="text-sm font-medium text-gray-900 truncate">{{ gc.title }}</span>
                      <span v-if="isLive(gc.id)"
                            class="flex-shrink-0 text-[10px] font-bold tracking-wider text-red-500
                                   bg-red-100 border border-red-200 rounded-full px-2 py-0.5 uppercase">
                        En vivo
                      </span>
                    </div>
                    <div class="text-xs mt-0.5"
                         :class="isLive(gc.id) ? 'text-red-400' : 'text-gray-400'">
                      {{ isLive(gc.id) ? 'El instructor está dando clase ahora' : (gc.description || 'Clase grupal') }}
                    </div>
                  </div>

                  <IconArrowRight :size="14" class="flex-shrink-0 transition-colors"
                                  :class="isLive(gc.id) ? 'text-red-300 group-hover:text-red-400' : 'text-gray-300 group-hover:text-brand-mint'" />
                </button>
              </div>
            </div>

          </template>

          <!-- ── CLASE GRUPAL ──────────────────────────────────────────── -->
          <template v-if="activeSection === 'groupclass' && selectedGroupClass">

            <!-- Header -->
            <div class="flex items-center gap-3">
              <button @click="activeSection = 'dashboard'"
                      class="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center
                             hover:bg-white transition-colors text-gray-400 flex-shrink-0">
                <IconArrowLeft :size="17" />
              </button>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <h2 class="font-display text-xl font-light text-gray-900 truncate">
                    {{ selectedGroupClass.title }}
                  </h2>
                  <span v-if="isLive(selectedGroupClass.id)"
                        class="flex-shrink-0 flex items-center gap-1 text-[10px] font-bold tracking-wider
                               text-red-500 bg-red-100 border border-red-200 rounded-full px-2 py-0.5 uppercase">
                    <span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                    En vivo
                  </span>
                </div>
                <p v-if="selectedGroupClass.description" class="text-xs text-gray-400 truncate">
                  {{ selectedGroupClass.description }}
                </p>
              </div>
            </div>

            <!-- Vocal analysis CTA -->
            <div class="card px-5 py-4 flex items-center justify-between gap-4"
                 :class="isLive(selectedGroupClass.id)
                   ? 'border-red-200 bg-red-50/30'
                   : 'bg-gradient-to-r from-emerald-50/60 to-teal-50/30 border-brand-mint/20'">
              <div>
                <div class="text-sm font-semibold text-gray-900 mb-0.5">
                  {{ isLive(selectedGroupClass.id) ? '¡Es tu momento de grabar!' : 'Análisis vocal' }}
                </div>
                <div class="text-xs text-gray-400">
                  {{ isLive(selectedGroupClass.id)
                    ? 'El instructor está en la sala. Graba tu análisis de tono.'
                    : 'Graba tu análisis cuando el instructor lo indique.' }}
                </div>
              </div>
              <button class="flex items-center gap-2 text-sm font-semibold text-white px-5 py-2.5
                             rounded-full transition-colors flex-shrink-0"
                      :class="isLive(selectedGroupClass.id)
                        ? 'bg-red-500 hover:bg-red-600'
                        : 'bg-brand-teal hover:bg-brand-teal/90'"
                      @click="activeSection = 'analysis'">
                <IconMicrophone :size="15" />
                Grabar
              </button>
            </div>

            <!-- Members grid -->
            <div class="card p-5">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-4">
                <IconUsers :size="16" class="text-brand-mint" />
                Compañeros de clase
                <span class="text-xs font-normal text-gray-400 ml-1">({{ classMembers.length }})</span>
              </div>

              <div v-if="classMembersLoading" class="text-sm text-gray-400 py-4 text-center">
                Cargando grupo...
              </div>

              <div v-else-if="classMembers.length === 0" class="text-sm text-gray-400 py-4 text-center">
                Aún no hay más miembros en esta clase.
              </div>

              <div v-else class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div v-for="member in classMembers" :key="member.user_id"
                     class="flex flex-col items-center gap-2 p-3 rounded-xl border transition-all duration-200"
                     :class="presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id && p.isRecording)
                       ? 'border-red-200 bg-red-50/30'
                       : presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id)
                         ? 'border-emerald-200 bg-emerald-50/20'
                         : 'border-gray-100'">

                  <!-- Avatar -->
                  <div class="relative">
                    <div class="w-14 h-14 rounded-full overflow-hidden bg-gradient-to-br
                                from-emerald-50 to-teal-100 flex items-center justify-center
                                ring-2 transition-all duration-300"
                         :class="presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id && p.isRecording)
                           ? 'ring-red-300'
                           : presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id)
                             ? 'ring-brand-mint/50'
                             : 'ring-transparent'">
                      <img v-if="member.avatar_url" :src="member.avatar_url"
                           class="w-full h-full object-cover" />
                      <span v-else class="font-display text-xl font-semibold text-brand-teal">
                        {{ (member.full_name?.[0] ?? '?').toUpperCase() }}
                      </span>
                    </div>
                    <!-- Status dot -->
                    <span class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white"
                          :class="presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id && p.isRecording)
                            ? 'bg-red-400'
                            : presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id)
                              ? 'bg-emerald-400'
                              : 'bg-gray-300'">
                    </span>
                  </div>

                  <!-- Name + status -->
                  <div class="text-center w-full min-w-0">
                    <p class="text-xs font-semibold text-gray-900 truncate">
                      {{ member.full_name || 'Estudiante' }}
                    </p>
                    <p class="text-[10px] mt-0.5"
                       :class="presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id && p.isRecording)
                         ? 'text-red-400 font-medium'
                         : presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id)
                           ? 'text-emerald-500'
                           : 'text-gray-400'">
                      {{ presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id && p.isRecording)
                          ? 'Grabando...'
                          : presenceByClass[selectedGroupClass.id]?.some(p => p.userId === member.user_id)
                            ? 'En línea'
                            : 'Desconectado' }}
                    </p>
                  </div>
                </div>
              </div>
            </div>

          </template>

          <!-- ── ANÁLISIS VOCAL ─────────────────────────────────────────── -->
          <template v-if="activeSection === 'analysis'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Análisis</strong> vocal
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Graba y analiza tu tono, nota y rango.</p>
            </div>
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
                        class="relative flex items-center gap-2 text-sm font-medium text-brand-teal
                               border border-brand-mint/40 hover:bg-emerald-50 px-5 py-2.5
                               rounded-full transition-all overflow-hidden"
                        :class="audioPlayingId === 'last' ? 'bg-emerald-50 border-brand-mint' : ''"
                        @click="playAudio('last', lastRecordingPath!)">
                  <span v-if="audioPlayingId === 'last'"
                        class="absolute inset-0 rounded-full bg-brand-mint/10 animate-ping opacity-60"></span>
                  <IconLoader2 v-if="audioLoadingId === 'last'" :size="15" class="animate-spin relative z-10" />
                  <IconPlayerPause v-else-if="audioPlayingId === 'last'" :size="15" class="relative z-10" />
                  <IconPlayerPlay v-else :size="15" class="relative z-10" />
                  <span class="relative z-10">
                    {{ audioLoadingId === 'last' ? 'Cargando...' : audioPlayingId === 'last' ? 'Pausar' : 'Reproducir grabación' }}
                  </span>
                </button>

                <span v-if="saving" class="text-xs text-brand-mint animate-pulse">
                  Guardando grabación…
                </span>
              </div>
            </div>
          </template>

          <!-- ── MIS SESIONES ───────────────────────────────────────────── -->
          <template v-if="activeSection === 'sessions'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Mis</strong> sesiones
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Clases programadas y accesos a salas virtuales.</p>
            </div>

            <!-- Loading -->
            <div v-if="sessionsLoading" class="card p-8 text-center text-sm text-gray-400">
              <IconLoader2 :size="22" class="animate-spin mx-auto mb-2 text-brand-mint" />
              Cargando sesiones...
            </div>

            <!-- Sin suscripciones -->
            <div v-else-if="subs.active.length === 0" class="card p-10 text-center">
              <IconCalendarEvent :size="32" class="mx-auto mb-3 text-gray-300" />
              <p class="text-sm font-medium text-gray-500">No tienes cursos activos</p>
              <p class="text-xs text-gray-400 mt-1 mb-4">Suscríbete a un curso para ver sus sesiones programadas.</p>
              <RouterLink to="/cursos" class="btn-primary text-sm">Ver cursos</RouterLink>
            </div>

            <template v-else>
              <!-- Próximas -->
              <div class="card p-6">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-4">
                  <IconCalendarEvent :size="17" class="text-brand-mint" /> Próximas sesiones
                </div>

                <div v-if="upcomingSessions.length === 0" class="text-center py-6">
                  <p class="text-sm text-gray-400">No tienes sesiones próximas programadas.</p>
                </div>

                <div v-else class="flex flex-col gap-3">
                  <div v-for="s in upcomingSessions" :key="s.id"
                       class="flex items-center gap-4 p-4 rounded-xl border border-brand-mint/20 bg-emerald-50/30">
                    <!-- Date bubble -->
                    <div class="bg-white border border-brand-mint/30 rounded-xl px-4 py-2.5 text-center flex-shrink-0">
                      <div class="font-display text-2xl font-light text-gray-900 leading-none">
                        {{ sessionDay(s.starts_at) }}
                      </div>
                      <div class="text-[10px] uppercase tracking-wider text-brand-mint font-semibold mt-0.5">
                        {{ sessionMonth(s.starts_at) }}
                      </div>
                    </div>

                    <div class="flex-1 min-w-0">
                      <div class="text-sm font-semibold text-gray-900 mb-1 truncate">
                        {{ s.courses?.title ?? 'Sesión' }}
                      </div>
                      <div class="flex flex-wrap gap-3 text-xs text-gray-400">
                        <span class="flex items-center gap-1">
                          <IconClock :size="12" /> {{ sessionTime(s.starts_at) }}
                        </span>
                        <span class="flex items-center gap-1">
                          <IconBrandGoogle :size="12" />
                          {{ platformLabel[s.platform] ?? s.platform }}
                        </span>
                      </div>
                    </div>

                    <div class="flex flex-col gap-1.5 flex-shrink-0">
                      <!-- Entrar a la sala (herramientas) -->
                      <button @click="router.push(`/aula/sesion/${s.id}`)"
                              class="btn-primary text-xs">
                        <IconMicrophone :size="13" /> Entrar a sala
                      </button>
                      <!-- Link directo a Meet (si existe) -->
                      <a v-if="s.meet_link" :href="s.meet_link" target="_blank"
                         class="flex items-center justify-center gap-1 text-xs text-brand-teal
                                hover:text-brand-mint transition-colors">
                        <IconExternalLink :size="12" />
                        {{ platformLabel[s.platform] ?? 'Abrir link' }}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Pasadas -->
              <div v-if="pastSessions.length > 0" class="card p-6">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-4">
                  <IconClock :size="17" class="text-gray-400" /> Sesiones pasadas
                </div>
                <div class="flex flex-col gap-2">
                  <div v-for="s in pastSessions.slice(0, 5)" :key="s.id"
                       class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50/50">
                    <div class="text-center flex-shrink-0 w-10">
                      <div class="text-sm font-semibold text-gray-500">{{ sessionDay(s.starts_at) }}</div>
                      <div class="text-[9px] uppercase tracking-wider text-gray-400">{{ sessionMonth(s.starts_at) }}</div>
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="text-xs font-medium text-gray-700 truncate">{{ s.courses?.title ?? 'Sesión' }}</div>
                      <div class="text-[10px] text-gray-400">{{ fmtSessionDate(s.starts_at) }}</div>
                    </div>
                    <button @click="router.push(`/aula/sesion/${s.id}`)"
                            class="text-xs text-brand-teal hover:text-brand-mint transition-colors flex items-center gap-1 flex-shrink-0">
                      <IconWaveSine :size="12" /> Ver grabaciones
                    </button>
                  </div>
                </div>
              </div>
            </template>
          </template>

          <!-- ── MIS CLASES PERSONALIZADAS ──────────────────────────────── -->
          <template v-if="activeSection === 'custom-classes'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Mis</strong> clases
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Clases personalizadas creadas especialmente para ti.</p>
            </div>

            <div v-if="customClassesLoading" class="card p-8 text-center text-sm text-gray-400">
              <IconLoader2 :size="22" class="animate-spin mx-auto mb-2 text-brand-mint" />
              Cargando clases...
            </div>

            <div v-else-if="customClasses.length === 0" class="card p-10 text-center">
              <IconUser :size="32" class="mx-auto mb-3 text-gray-300" />
              <p class="text-sm font-medium text-gray-500">Todavía no tienes clases personalizadas</p>
              <p class="text-xs text-gray-400 mt-1">Cuando tu instructora te programe una, aparecerá aquí.</p>
            </div>

            <div v-else class="card divide-y divide-gray-50 overflow-hidden">
              <div v-for="c in customClasses" :key="c.id" class="p-6 flex flex-col gap-3">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="text-sm font-semibold text-gray-900">{{ c.title }}</div>
                    <p v-if="c.description" class="text-xs text-gray-400 mt-0.5">{{ c.description }}</p>
                  </div>
                  <span class="text-[10px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0"
                        :class="c.status === 'paid' ? 'bg-brand-salmon-soft/40 text-brand-wine' : c.status === 'cancelled' ? 'bg-gray-100 text-gray-400' : 'bg-amber-50 text-amber-600'">
                    {{ c.status === 'paid' ? 'Pagada' : c.status === 'cancelled' ? 'Cancelada' : 'Pendiente de pago' }}
                  </span>
                </div>

                <div v-for="s in [...c.custom_class_schedules].sort((a, b) => a.class_date.localeCompare(b.class_date))" :key="s.class_date"
                     class="flex items-center gap-1.5 text-xs text-gray-500">
                  <IconCalendarEvent :size="13" class="text-brand-wine flex-shrink-0" />
                  {{ fmtCustomClassSchedule(s) }}
                </div>

                <a v-if="c.status === 'paid' && c.meet_link" :href="c.meet_link" target="_blank"
                   class="inline-flex items-center gap-2 bg-brand-wine text-white font-semibold text-sm
                          px-4 py-2 rounded-full hover:bg-brand-coffee active:scale-95 transition-all duration-200 w-fit mt-1">
                  <IconExternalLink :size="13" /> Unirme a la clase
                </a>
                <RouterLink v-else-if="c.status === 'pending'" :to="`/checkout-clase/${c.id}`"
                            class="inline-flex items-center gap-2 bg-brand-wine text-white font-semibold text-sm
                                   px-4 py-2 rounded-full hover:bg-brand-coffee active:scale-95 transition-all duration-200 w-fit mt-1">
                  <IconLock :size="13" /> Completar pago
                </RouterLink>
              </div>
            </div>
          </template>

          <!-- ── MIS CURSOS ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'courses'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Mis</strong> cursos
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Cursos activos en tu suscripción.</p>
            </div>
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
                     class="rounded-xl border border-gray-100 hover:border-brand-mint/30 transition-colors bg-white overflow-hidden">
                  <div class="flex items-center gap-4 p-4">
                    <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100
                                flex items-center justify-center flex-shrink-0">
                      <IconMusic :size="18" class="text-brand-teal" />
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm font-semibold text-gray-900 truncate">{{ course.title }}</div>
                      <div class="text-xs text-gray-400 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>
                          {{
                            course.level === 'beginner' ? 'Básico'
                            : course.level === 'intermediate' ? 'Intermedio'
                            : 'Avanzado'
                          }}
                        </span>
                        <template v-if="schedulesForCourse(course.id).length > 0">
                          <span class="text-gray-200">·</span>
                          <span class="text-brand-teal font-medium">
                            {{ schedulesForCourse(course.id).length }}
                            {{ schedulesForCourse(course.id).length === 1 ? 'clase programada' : 'clases programadas' }}
                          </span>
                        </template>
                      </div>
                    </div>
                    <AppBadge variant="active">Activo</AppBadge>
                    <button v-if="schedulesForCourse(course.id).length > 0"
                            @click="toggleCourseSchedule(course.id)"
                            class="text-xs font-medium text-brand-teal hover:underline flex items-center gap-1 flex-shrink-0">
                      <IconCalendarEvent :size="14" />
                      {{ expandedScheduleCourse === course.id ? 'Ocultar horario' : 'Ver horario' }}
                    </button>
                  </div>

                  <div v-if="expandedScheduleCourse === course.id" class="border-t border-gray-50 p-4 bg-gray-50/40">
                    <ScheduleCalendar :schedules="schedulesForCourse(course.id)" />
                  </div>

                  <div v-else-if="schedulesForCourse(course.id).length === 0"
                       class="border-t border-gray-50 px-4 py-3 text-xs text-amber-600 bg-amber-50/40">
                    Horario de clases aún no asignado para este curso.
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ── GRABACIONES ────────────────────────────────────────────── -->
          <template v-if="activeSection === 'recordings'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Mis</strong> grabaciones
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Historial completo de análisis vocales.</p>
            </div>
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
                            @click="playAudio(rec.id, rec.audio_url!)"
                            class="relative flex items-center gap-1 text-xs font-medium
                                   transition-all duration-200 px-2.5 py-1 rounded-full"
                            :class="audioPlayingId === rec.id
                              ? 'text-brand-teal bg-emerald-50 border border-brand-mint/30'
                              : 'text-brand-teal hover:text-brand-mint'">
                      <span v-if="audioPlayingId === rec.id"
                            class="absolute inset-0 rounded-full bg-brand-mint/10 animate-ping opacity-50"></span>
                      <IconLoader2 v-if="audioLoadingId === rec.id" :size="13" class="animate-spin relative z-10" />
                      <IconPlayerPause v-else-if="audioPlayingId === rec.id" :size="13" class="relative z-10" />
                      <IconPlayerPlay v-else :size="13" class="relative z-10" />
                      <span class="relative z-10">
                        {{ audioLoadingId === rec.id ? 'Cargando...' : audioPlayingId === rec.id ? 'Pausar' : 'Reproducir' }}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ── PROGRESO ───────────────────────────────────────────────── -->
          <template v-if="activeSection === 'progress'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Mi</strong> progreso
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Evolución de tu rango y técnica vocal.</p>
            </div>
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

          <!-- ── MIS PAGOS ──────────────────────────────────────────────── -->
          <template v-if="activeSection === 'payments'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Mis</strong> pagos
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Historial de compras y cuotas pendientes.</p>
            </div>

            <!-- Cuotas pendientes -->
            <div class="card p-6 flex flex-col gap-4">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <IconClock :size="18" class="text-brand-mint" />
                Próximas cuotas
              </div>
              <div v-if="pendingInstallments.length === 0" class="text-sm text-gray-400 py-2">
                No tienes cuotas pendientes.
              </div>
              <div v-else class="flex flex-col gap-2">
                <div v-for="i in pendingInstallments" :key="`${i.installment_number}-${i.due_date}`"
                     class="flex items-center justify-between gap-3 p-3.5 rounded-xl border"
                     :class="i.status === 'failed' ? 'border-amber-200 bg-amber-50/40' : 'border-gray-100'">
                  <div class="flex items-center gap-2 text-sm">
                    <IconAlertTriangle v-if="i.status === 'failed'" :size="14" class="text-amber-500 flex-shrink-0" />
                    <span class="text-gray-700">Cuota {{ i.installment_number }} · {{ fmtDueDate(i.due_date) }}</span>
                  </div>
                  <span class="text-sm font-medium text-gray-900">
                    ${{ Math.round(i.amount_in_cents / 100).toLocaleString('es-CO') }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Historial de compras -->
            <div class="card p-6 flex flex-col gap-4">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <IconCreditCard :size="18" class="text-brand-mint" />
                Historial de compras
              </div>
              <div v-if="studentTransactionsLoading" class="text-sm text-gray-400">Cargando...</div>
              <div v-else-if="studentTransactions.length === 0" class="text-sm text-gray-400 py-2">
                Todavía no tienes compras.
              </div>
              <div v-else class="flex flex-col gap-2">
                <div v-for="t in studentTransactions" :key="`${t.kind}-${t.id}`"
                     class="flex items-center gap-3 p-3.5 rounded-xl border border-gray-100">
                  <span class="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0"
                        :class="t.kind === 'course' ? 'bg-brand-mint/10 text-brand-teal' : 'bg-brand-salmon-soft/40 text-brand-wine'">
                    {{ t.kind === 'course' ? 'Curso' : 'Material' }}
                  </span>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium text-gray-800 truncate">{{ t.title }}</div>
                    <div class="text-xs text-gray-400">
                      {{ new Date(t.date).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) }}
                      · ${{ t.amount.toLocaleString('es-CO') }}
                    </div>
                  </div>
                  <span :class="['text-xs font-semibold px-2.5 py-0.5 rounded-full border flex-shrink-0',
                                 txStatusColor(t)]">
                    {{ TX_STATUS_LABEL[t.status] ?? t.status }}
                  </span>
                </div>
              </div>
            </div>
          </template>

          <!-- ── CONFIGURACIÓN ──────────────────────────────────────────── -->
          <template v-if="activeSection === 'settings'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Configuración</strong> de cuenta
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Actualiza tu perfil, foto y contraseña.</p>
            </div>

            <!-- Avatar + nombre -->
            <div class="card p-6 flex flex-col gap-5">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <IconSettings :size="18" class="text-brand-mint" />
                Mi perfil
              </div>

              <!-- Avatar -->
              <div class="flex items-center gap-5">
                <label class="cursor-pointer group relative flex-shrink-0">
                  <div class="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br from-emerald-50
                              to-teal-100 border-2 border-transparent group-hover:border-brand-mint/50
                              transition-colors flex items-center justify-center">
                    <img v-if="auth.avatarUrl" :src="auth.avatarUrl"
                         class="w-full h-full object-cover" />
                    <span v-else
                          class="font-display text-3xl font-semibold text-brand-teal">
                      {{ auth.avatarInitial }}
                    </span>
                  </div>
                  <div class="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full
                              bg-brand-mint flex items-center justify-center shadow-sm">
                    <IconLoader2 v-if="avatarUploading" :size="13" class="text-white animate-spin" />
                    <IconCamera v-else :size="13" class="text-white" />
                  </div>
                  <input ref="avatarInputRef" type="file" accept="image/*"
                         class="hidden" @change="onAvatarChange" />
                </label>
                <div class="flex-1 min-w-0">
                  <div class="font-medium text-gray-900">{{ auth.displayName }}</div>
                  <div class="text-xs text-gray-400 mt-0.5">{{ auth.user?.email }}</div>
                  <div class="text-xs text-gray-300 mt-1">Haz clic en la foto para cambiarla</div>
                </div>
              </div>

              <!-- Nombre -->
              <div class="flex flex-col gap-1.5">
                <label class="text-xs font-medium text-gray-600">Nombre completo</label>
                <div class="flex gap-2">
                  <input v-model="settingsName" type="text" placeholder="Tu nombre"
                         class="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm
                                outline-none focus:border-brand-mint transition-colors" />
                  <button class="btn-primary px-4 py-2.5 text-sm flex-shrink-0"
                          :disabled="settingsSaving"
                          @click="saveProfile">
                    <IconLoader2 v-if="settingsSaving" :size="15" class="animate-spin" />
                    <IconDeviceFloppy v-else :size="15" />
                    Guardar
                  </button>
                </div>
              </div>

              <!-- Feedback -->
              <div v-if="settingsMsg"
                   :class="settingsMsg.ok
                     ? 'bg-emerald-50 border-brand-mint/30 text-brand-teal'
                     : 'bg-red-50 border-red-200 text-red-600'"
                   class="text-xs border rounded-xl px-4 py-2.5">
                {{ settingsMsg.text }}
              </div>
            </div>

            <!-- Suscripción activa -->
            <div class="card p-6 flex flex-col gap-4">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <IconCreditCard :size="18" class="text-brand-mint" />
                Mi suscripción
              </div>

              <div v-if="subs.loading" class="text-sm text-gray-400">Cargando...</div>

              <div v-else-if="subs.active.length === 0"
                   class="text-sm text-gray-400 py-2">
                Sin suscripción activa.
                <RouterLink to="/cursos" class="text-brand-teal hover:underline ml-1">
                  Ver cursos →
                </RouterLink>
              </div>

              <div v-else class="flex flex-col gap-3">
                <div v-for="sub in subs.active" :key="sub.id"
                     class="flex flex-col gap-2 p-4 rounded-xl border border-emerald-100
                            bg-emerald-50/30">
                  <div class="flex items-center gap-4">
                    <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-mint to-brand-teal
                                flex items-center justify-center flex-shrink-0">
                      <IconMusic :size="16" class="text-white" />
                    </div>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm font-semibold text-gray-900 truncate">
                        {{ courseStore.courses.find(c => c.id === sub.course_id)?.title ?? 'Curso' }}
                      </div>
                      <div class="text-xs text-gray-400 mt-0.5">
                        Desde {{ new Date(sub.starts_at).toLocaleDateString('es-CO', { day:'2-digit', month:'short', year:'numeric' }) }}
                        <template v-if="!paymentPlans[sub.id]">
                          · Vence {{ sub.expires_at ? new Date(sub.expires_at).toLocaleDateString('es-CO', { day:'2-digit', month:'short', year:'numeric' }) : '—' }}
                        </template>
                      </div>
                    </div>
                    <span class="text-xs font-semibold text-emerald-600 bg-emerald-100
                                 px-2.5 py-1 rounded-full flex-shrink-0">Activa</span>
                  </div>

                  <!-- Plan de cuotas propio, si el curso se pagó a cuotas -->
                  <div v-if="paymentPlans[sub.id]"
                       class="flex items-center justify-between gap-2 text-xs pl-[52px] pt-2 border-t border-emerald-100/60">
                    <span class="text-gray-500">
                      {{ paymentPlans[sub.id].paid }}/{{ paymentPlans[sub.id].total }} cuotas pagadas
                    </span>
                    <span v-if="paymentPlans[sub.id].nextDue"
                          :class="paymentPlans[sub.id].hasIssue ? 'text-amber-600 font-medium flex items-center gap-1' : 'text-gray-400'">
                      <IconAlertTriangle v-if="paymentPlans[sub.id].hasIssue" :size="12" />
                      Próxima cuota: {{ fmtDueDate(paymentPlans[sub.id].nextDue!.due_date) }} ·
                      ${{ Math.round(paymentPlans[sub.id].nextDue!.amount_in_cents / 100).toLocaleString('es-CO') }}
                    </span>
                    <span v-else class="text-gray-400">Plan completado</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Cambiar contraseña -->
            <div class="card p-6 flex flex-col gap-5">
              <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <IconKey :size="18" class="text-brand-mint" />
                Cambiar contraseña
              </div>

              <div class="flex flex-col gap-3">
                <div class="flex flex-col gap-1.5">
                  <label class="text-xs font-medium text-gray-600">Nueva contraseña</label>
                  <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                              focus-within:border-brand-mint transition-colors">
                    <IconLock :size="16" class="text-gray-300 flex-shrink-0" />
                    <input v-model="newPassword"
                           :type="showPassword ? 'text' : 'password'"
                           placeholder="Mínimo 6 caracteres" minlength="6"
                           class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300" />
                    <button type="button" @click="showPassword = !showPassword"
                            class="text-gray-300 hover:text-gray-500 transition-colors">
                      <IconEyeOff v-if="showPassword" :size="15" />
                      <IconEye v-else :size="15" />
                    </button>
                  </div>
                </div>

                <div class="flex flex-col gap-1.5">
                  <label class="text-xs font-medium text-gray-600">Confirmar contraseña</label>
                  <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                              focus-within:border-brand-mint transition-colors">
                    <IconLock :size="16" class="text-gray-300 flex-shrink-0" />
                    <input v-model="confirmPassword"
                           :type="showPassword ? 'text' : 'password'"
                           placeholder="Repite la contraseña"
                           class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300" />
                  </div>
                </div>

                <button class="btn-primary justify-center"
                        :disabled="passwordSaving || !newPassword"
                        @click="savePassword">
                  <IconLoader2 v-if="passwordSaving" :size="15" class="animate-spin" />
                  <IconKey v-else :size="15" />
                  {{ passwordSaving ? 'Actualizando...' : 'Actualizar contraseña' }}
                </button>

                <div v-if="passwordMsg"
                     :class="passwordMsg.ok
                       ? 'bg-emerald-50 border-brand-mint/30 text-brand-teal'
                       : 'bg-red-50 border-red-200 text-red-600'"
                     class="text-xs border rounded-xl px-4 py-2.5">
                  {{ passwordMsg.text }}
                </div>
              </div>
            </div>

            <!-- Cerrar sesión -->
            <div class="card p-5">
              <button @click="signOut"
                      class="flex items-center gap-2 text-sm text-red-500 hover:text-red-600
                             hover:bg-red-50 px-4 py-2.5 rounded-xl transition-colors">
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

<style scoped>
/* ── Live class alert ── */
@keyframes live-glow {
  0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0), 0 4px 20px rgba(239,68,68,0.35); }
  50%       { box-shadow: 0 0 0 6px rgba(239,68,68,0.15), 0 4px 28px rgba(239,68,68,0.55); }
}
@keyframes shimmer-sweep {
  0%   { transform: translateX(-100%) skewX(-15deg); }
  100% { transform: translateX(300%) skewX(-15deg); }
}

.live-alert {
  background: linear-gradient(135deg, #dc2626, #e11d48, #dc2626);
  animation: live-glow 2s ease-in-out infinite;
}
.live-shimmer {
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
  animation: shimmer-sweep 2.8s ease-in-out infinite;
}

/* ── Transitions ── */
.fade-down-enter-active,
.fade-down-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.fade-down-enter-from,
.fade-down-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-left-enter-active,
.slide-left-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.slide-left-enter-from,
.slide-left-leave-to {
  opacity: 0;
  transform: translateX(-16px);
}
</style>
