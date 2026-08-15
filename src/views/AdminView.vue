<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import {
  IconLayoutDashboard, IconUsers, IconCreditCard,
  IconCalendarEvent, IconBooks, IconEdit, IconTrash,
  IconPlus, IconCheck, IconX, IconBrandGoogle,
  IconClock, IconLink, IconRefresh, IconPhoto,
  IconToggleLeft, IconToggleRight, IconCurrencyDollar,
  IconDoor, IconCopy, IconExternalLink, IconLoader2,
  IconLogout, IconUser, IconStar,
  IconBrandInstagram, IconBrandYoutube, IconGripVertical,
  IconMenu2, IconHome, IconShoppingBag, IconFileTypePdf,
  IconUpload, IconAlertTriangle, IconCoins,
  IconMessageCircle, IconSettings, IconMail, IconWaveSine, IconClipboard,
} from '@tabler/icons-vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { optimizeImage } from '@/composables/useImageOptimizer'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useMaterialPurchasesStore } from '@/stores/materialPurchases'
import AppLogo from '@/components/ui/AppLogo.vue'
import AdminScheduleEditor from '@/components/ui/AdminScheduleEditor.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import { TECHNIQUE_ICON_OPTIONS, techniqueIcon } from '@/lib/techniqueIcons'

const auth              = useAuthStore()
const subsStore         = useSubscriptionsStore()
const materialPurchases = useMaterialPurchasesStore()

const navMenuOpen  = ref(false)
const drawerOpen   = ref(false)
function toggleNavMenu()  { navMenuOpen.value  = !navMenuOpen.value }
function closeNavMenu()   { navMenuOpen.value  = false }
function toggleDrawer()   { drawerOpen.value   = !drawerOpen.value }
function closeDrawer()    { drawerOpen.value   = false }

async function signOut() {
  closeNavMenu()
  await auth.signOut()
  subsStore.clear()
  materialPurchases.clear()
  router.push('/')
}

// ── Types ────────────────────────────────────────────────────────────────
type Profile = {
  id: string; email: string | null; full_name: string | null
  role: string; created_at: string
}
type InstallmentRow = {
  id: string; installment_number: number; due_date: string
  amount_in_cents: number; status: string; attempt_count: number
}
type PaymentPlanRow = {
  id: string; installments_count: number; status: string
  installments: InstallmentRow[]
}
type SubRow = {
  id: string; status: string; starts_at: string; expires_at: string | null
  payment_reference: string | null; wompi_transaction_id: string | null
  payment_provider: string
  profiles: { full_name: string | null; email: string | null } | null
  courses:  { title: string; price: number; currency: string } | null
  payment_plans: PaymentPlanRow[] | null
}
type SessionRow = {
  id: string; starts_at: string; ends_at: string
  meet_link: string | null; platform: string
  courses: { title: string } | null
}
type CustomClassRow = {
  id: string; title: string; description: string | null
  meet_link: string | null; platform: string; student_id: string
  status: string; price: number; price_usd: number | null; currency: string
  student: { full_name: string | null; email: string | null } | null
  custom_class_schedules: { class_date: string; start_time: string; end_time: string }[]
}
type Course = {
  id: string; title: string; description: string | null; level: string
  price: number; currency: string; price_usd: number | null
  cover_url: string | null; is_active: boolean; end_date: string | null
}
type Material = {
  id: string; title: string; description: string | null
  price: number; currency: string; price_usd: number | null; cover_url: string | null
  file_path: string | null; file_size_bytes: number | null; page_count: number | null
  preview_pages: number; preview_url: string | null; preview_status: string
  is_active: boolean; created_at: string
}

const router = useRouter()

// ── Section ──────────────────────────────────────────────────────────────
const activeSection = ref('dashboard')
const nav = [
  { id: 'dashboard',      label: 'Dashboard',        icon: IconLayoutDashboard },
  { id: 'users',          label: 'Usuarios',          icon: IconUsers },
  { id: 'subscriptions',  label: 'Suscripciones',     icon: IconCreditCard },
  { id: 'payments',       label: 'Transacciones',     icon: IconCoins },
  { id: 'sessions',       label: 'Clases',            icon: IconCalendarEvent },
  { id: 'courses',        label: 'Cursos',            icon: IconBooks },
  { id: 'groupclasses',   label: 'Clases Grupales',   icon: IconDoor },
  { id: 'instructors',    label: 'Instructoras',       icon: IconStar },
  { id: 'techniques',     label: 'Técnicas y enfoques', icon: IconWaveSine },
  { id: 'materials',      label: 'Tienda',            icon: IconShoppingBag },
  { id: 'clasetiers',     label: 'Clase Personalizada', icon: IconMessageCircle },
  { id: 'settings',       label: 'Configuración',      icon: IconSettings },
  { id: 'newsletter',     label: 'Newsletter',         icon: IconMail },
]

// ── Dashboard stats ──────────────────────────────────────────────────────
const stats = ref({ users: 0, activeSubs: 0, upcomingSessions: 0 })

async function loadStats() {
  if (!supabase) return
  const [u, s, se] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).gte('starts_at', new Date().toISOString()),
  ])
  stats.value.users           = u.count ?? 0
  stats.value.activeSubs      = s.count ?? 0
  stats.value.upcomingSessions = se.count ?? 0
}

// ── Dashboard revenue chart (current month, by provider) ────────────────
const monthLabel = computed(() => {
  const s = new Date().toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
})

const monthChart = computed(() => {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const days = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, wompi: 0, paypal: 0, total: 0 }))
  let totalWompi = 0
  let totalPaypal = 0

  for (const t of transactions.value) {
    const isRevenue = (t.kind === 'course' && t.status === 'active') || (t.kind === 'material' && t.status === 'completed')
    if (!isRevenue) continue
    const d = new Date(t.date)
    if (d.getFullYear() !== y || d.getMonth() !== m) continue
    const row = days[d.getDate() - 1]
    if (t.provider === 'wompi')       { row.wompi += t.amount;  totalWompi += t.amount }
    else if (t.provider === 'paypal') { row.paypal += t.amount; totalPaypal += t.amount }
    row.total = row.wompi + row.paypal
  }

  return { days, totalWompi, totalPaypal, total: totalWompi + totalPaypal }
})

function smoothWavePath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return ''
  let d = `M ${points[0].x},${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`
  }
  return d
}

const CHART_W = 720
const CHART_H = 180
const CHART_PAD = 8

const chartGeometry = computed(() => {
  const days = monthChart.value.days
  const maxVal = Math.max(...days.map(d => d.total), 1)
  const stepX = (CHART_W - CHART_PAD * 2) / Math.max(days.length - 1, 1)
  const points = days.map((d, i) => ({
    x: CHART_PAD + i * stepX,
    y: CHART_H - CHART_PAD - (d.total / maxVal) * (CHART_H - CHART_PAD * 2),
  }))
  const linePath = smoothWavePath(points)
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x},${CHART_H} L ${points[0].x},${CHART_H} Z`
    : ''
  return { points, linePath, areaPath }
})

// ── Users ────────────────────────────────────────────────────────────────
const users        = ref<Profile[]>([])
const usersLoading = ref(false)
const editingUser  = ref<Profile | null>(null)
const editRole     = ref('estudiante')
const roleOptions = [
  { value: 'estudiante', label: 'Estudiante' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'admin', label: 'Admin' },
]

async function loadUsers() {
  if (!supabase) return
  usersLoading.value = true
  const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
  users.value        = (data ?? []) as unknown as Profile[]
  usersLoading.value = false
}

function startEditUser(u: Profile) {
  editingUser.value = u
  editRole.value    = u.role
}

async function saveUser() {
  if (!supabase || !editingUser.value) return
  await supabase.from('profiles').update({ role: editRole.value }).eq('id', editingUser.value.id)
  const idx = users.value.findIndex(u => u.id === editingUser.value!.id)
  if (idx !== -1) users.value[idx].role = editRole.value
  editingUser.value = null
}

async function deleteUser(id: string) {
  if (!supabase || !confirm('¿Eliminar este usuario?')) return
  await supabase.from('profiles').delete().eq('id', id)
  users.value = users.value.filter(u => u.id !== id)
}

// ── Subscriptions ────────────────────────────────────────────────────────
const subs        = ref<SubRow[]>([])
const subsLoading = ref(false)
const subsFilter  = ref('all')
const subsFilterOptions = [
  { value: 'all', label: 'Todas' },
  { value: 'active', label: 'Activas' },
  { value: 'cancelled', label: 'Canceladas' },
]

async function loadSubs() {
  if (!supabase) return
  subsLoading.value = true
  let q = supabase.from('subscriptions')
    .select(`*, profiles(full_name, email), courses(title, price, currency),
      payment_plans(id, installments_count, status,
        installments(id, installment_number, due_date, amount_in_cents, status, attempt_count))`)
    .order('created_at', { ascending: false })
  if (subsFilter.value !== 'all') q = q.eq('status', subsFilter.value)
  const { data } = await q
  subs.value        = (data ?? []) as unknown as SubRow[]
  subsLoading.value = false
}

async function toggleSubStatus(sub: SubRow) {
  if (!supabase) return
  // 'inactive' nunca fue un valor válido de status (el check constraint no lo permite) —
  // 'cancelled' es el equivalente real de "el admin desactivó manualmente esta suscripción".
  const next = sub.status === 'active' ? 'cancelled' : 'active'
  await supabase.from('subscriptions').update({ status: next }).eq('id', sub.id)
  sub.status = next
}

// ── Plan de cuotas por suscripción ──────────────────────────────────────
const installmentsModalSub = ref<SubRow | null>(null)

const INSTALLMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente', paid: 'Pagada', failed: 'Falló', overdue: 'Vencida',
}
const INSTALLMENT_STATUS_COLOR: Record<string, string> = {
  pending: 'bg-gray-50 text-gray-500 border-gray-200',
  paid:    'bg-emerald-50 text-brand-teal border-brand-mint/40',
  failed:  'bg-amber-50 text-amber-600 border-amber-200',
  overdue: 'bg-red-50 text-red-500 border-red-200',
}

function fmtDueDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function planProgress(plan: PaymentPlanRow | null) {
  if (!plan) return null
  return {
    paid: plan.installments.filter(i => i.status === 'paid').length,
    total: plan.installments_count,
    planStatus: plan.status,
  }
}

function nextDueInstallment(plan: PaymentPlanRow | null) {
  if (!plan) return null
  return [...plan.installments]
    .filter(i => i.status === 'pending' || i.status === 'failed')
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0] ?? null
}

// ── Transacciones (cursos + materiales, todos los estados) ────────────────
type MaterialPurchaseRow = {
  id: string; status: string; purchased_at: string
  payment_reference: string | null; wompi_transaction_id: string | null
  payment_provider: string
  profiles: { full_name: string | null; email: string | null } | null
  materials: { title: string; price: number; currency: string } | null
}

type TransactionRow = {
  id: string
  kind: 'course' | 'material'
  title: string
  customer: string
  amount: number
  currency: string
  status: string
  date: string
  provider: string
  paymentPlan: PaymentPlanRow | null
  subRow: SubRow | null // para reabrir el modal de cuotas (solo cursos con plan)
}

const transactions        = ref<TransactionRow[]>([])
const transactionsLoading = ref(false)
const transactionsFilter  = ref<'all' | 'course' | 'material'>('all')
const transactionsFilterOptions = [
  { value: 'all', label: 'Todas' },
  { value: 'course', label: 'Cursos' },
  { value: 'material', label: 'Materiales' },
]

const filteredTransactions = computed(() =>
  transactionsFilter.value === 'all'
    ? transactions.value
    : transactions.value.filter(t => t.kind === transactionsFilter.value)
)

async function loadTransactions() {
  if (!supabase) return
  transactionsLoading.value = true
  const [subsRes, materialsRes] = await Promise.all([
    supabase.from('subscriptions')
      .select(`*, profiles(full_name, email), courses(title, price, currency),
        payment_plans(id, installments_count, status,
          installments(id, installment_number, due_date, amount_in_cents, status, attempt_count))`)
      .order('created_at', { ascending: false }),
    supabase.from('material_purchases')
      .select('*, profiles(full_name, email), materials(title, price, currency)')
      .order('purchased_at', { ascending: false }),
  ])

  const courseRows: TransactionRow[] = ((subsRes.data ?? []) as unknown as SubRow[]).map(s => ({
    id: s.id, kind: 'course',
    title:    s.courses?.title ?? '—',
    customer: s.profiles?.full_name || s.profiles?.email || '—',
    amount:   s.courses?.price ?? 0,
    currency: s.courses?.currency ?? 'COP',
    status:   s.status,
    date:     s.starts_at,
    provider: s.payment_provider,
    paymentPlan: s.payment_plans?.[0] ?? null,
    subRow: s,
  }))

  const materialRows: TransactionRow[] = ((materialsRes.data ?? []) as unknown as MaterialPurchaseRow[]).map(m => ({
    id: m.id, kind: 'material',
    title:    m.materials?.title ?? '—',
    customer: m.profiles?.full_name || m.profiles?.email || '—',
    amount:   m.materials?.price ?? 0,
    currency: m.materials?.currency ?? 'COP',
    status:   m.status,
    date:     m.purchased_at,
    provider: m.payment_provider,
    paymentPlan: null,
    subRow: null,
  }))

  transactions.value = [...courseRows, ...materialRows].sort((a, b) => b.date.localeCompare(a.date))
  transactionsLoading.value = false
}

const PROVIDER_LABEL: Record<string, string> = { wompi: 'Wompi', paypal: 'PayPal' }
const PROVIDER_COLOR: Record<string, string> = {
  wompi:  'bg-amber-50 text-amber-700 border-amber-200',
  paypal: 'bg-blue-50 text-blue-700 border-blue-200',
}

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

// ── Sessions ─────────────────────────────────────────────────────────────
const sessions           = ref<SessionRow[]>([])
const customClasses      = ref<CustomClassRow[]>([])
const sessionsLoading    = ref(false)
const showNewSession     = ref(false)
const courses            = ref<Course[]>([])
const students           = ref<Profile[]>([])
const savingCustomClass  = ref(false)
const createdCheckoutUrl = ref<string | null>(null)
// Si esto tiene un id, "Guardar clase" actualiza esa clase personalizada en vez de crear una
// nueva — se llena desde startEditCustomClass() al hacer clic en "Editar" en la lista.
const editingCustomClassId = ref<string | null>(null)

// Sentinel en el mismo select de "Curso" — no es un id real, dispara el modo "clase
// personalizada" del formulario (estudiante + precio propio) en vez de ligarla a un curso.
const CUSTOM_CLASS_OPTION = '__custom__'

const newSession = ref({
  course_id: '', meet_link: '', platform: 'meet',
  // Solo se usan cuando course_id === CUSTOM_CLASS_OPTION:
  student_id: '', title: '', description: '',
  price: 0, price_usd: null as number | null,
})
// Antes era un solo datetime-local; ahora el mismo calendario multi-fecha que ya usamos para
// el horario de cursos (AdminScheduleEditor) — una "Nueva clase" puede generar varias fechas
// de una sola vez (ej. un curso con clase los martes y jueves, o un paquete de clases
// personalizadas), en vez de repetir el formulario una fecha a la vez.
type ClassSlot = { class_date: string; start_time: string; end_time: string }
const classSlots = ref<ClassSlot[]>([])

const platformOptions = [
  { value: 'meet', label: 'Google Meet' },
  { value: 'zoom', label: 'Zoom' },
  { value: 'teams', label: 'Microsoft Teams' },
]
const newSessionCourseOptions = computed(() => [
  { value: '', label: 'Selecciona un curso' },
  { value: CUSTOM_CLASS_OPTION, label: 'Clase personalizada' },
  ...courses.value.map(c => ({ value: c.id, label: c.title })),
])
const newClassCourseOptions = computed(() => [
  { value: '', label: 'Sin curso (acceso libre)' },
  ...courses.value.map(c => ({ value: c.id, label: c.title })),
])
const studentOptions = computed(() => [
  { value: '', label: 'Selecciona un estudiante' },
  ...students.value.map(s => ({ value: s.id, label: s.full_name ?? s.email ?? s.id })),
])
const isCustomClass = computed(() => newSession.value.course_id === CUSTOM_CLASS_OPTION)

async function loadSessions() {
  if (!supabase) return
  sessionsLoading.value = true
  const [{ data: sessionsData }, { data: customData }] = await Promise.all([
    supabase.from('sessions').select('*, courses(title)').order('starts_at', { ascending: true }),
    supabase.from('custom_classes')
      .select(`id, title, description, meet_link, platform, student_id, status, price, price_usd, currency,
        student:profiles!custom_classes_student_id_fkey(full_name, email),
        custom_class_schedules(class_date, start_time, end_time)`)
      .order('created_at', { ascending: false }),
  ])
  sessions.value        = (sessionsData ?? []) as unknown as SessionRow[]
  customClasses.value   = (customData ?? []) as unknown as CustomClassRow[]
  sessionsLoading.value = false
}

async function loadCourses() {
  if (!supabase) return
  const { data } = await supabase.from('courses').select('*').order('title')
  courses.value = (data ?? []) as Course[]
}

async function loadStudents() {
  if (!supabase) return
  const { data } = await supabase.from('profiles').select('*').eq('role', 'estudiante').order('full_name')
  students.value = (data ?? []) as unknown as Profile[]
}

function resetNewSessionForm() {
  newSession.value = { course_id: '', meet_link: '', platform: 'meet', student_id: '', title: '', description: '', price: 0, price_usd: null }
  classSlots.value = []
  editingCustomClassId.value = null
}

// Abre el form limpio para crear — separado de startEditCustomClass para que un intento de
// edición cancelado nunca deje `editingCustomClassId` pegado y una "Nueva clase" posterior
// termine sobrescribiendo la clase que se estaba editando en vez de crear una nueva.
function openNewSessionForm() {
  resetNewSessionForm()
  showNewSession.value = true
}

function closeSessionForm() {
  showNewSession.value = false
  resetNewSessionForm()
}

function startEditCustomClass(c: CustomClassRow) {
  newSession.value = {
    course_id:   CUSTOM_CLASS_OPTION,
    meet_link:   c.meet_link ?? '',
    platform:    c.platform,
    student_id:  c.student_id,
    title:       c.title,
    description: c.description ?? '',
    price:       c.price,
    price_usd:   c.price_usd,
  }
  classSlots.value = c.custom_class_schedules.map(s => ({ ...s }))
  editingCustomClassId.value = c.id
  showNewSession.value = true
}

async function saveSession() {
  if (!supabase || classSlots.value.length === 0) return

  if (isCustomClass.value) {
    if (!newSession.value.student_id || !newSession.value.title) return
    savingCustomClass.value = true

    const payload = {
      student_id:  newSession.value.student_id,
      title:       newSession.value.title,
      description: newSession.value.description || null,
      meet_link:   newSession.value.meet_link || null,
      platform:    newSession.value.platform,
      price:       newSession.value.price,
      price_usd:   newSession.value.price_usd || null,
    }

    let customClassId = editingCustomClassId.value
    if (customClassId) {
      const { error } = await supabase.from('custom_classes').update(payload).eq('id', customClassId)
      if (error) { savingCustomClass.value = false; return }
      // Reemplazamos el horario completo — más simple y seguro que reconciliar fecha por
      // fecha, y de todas formas siempre se reescribe entero desde el mismo calendario.
      await supabase.from('custom_class_schedules').delete().eq('custom_class_id', customClassId)
    } else {
      const { data, error } = await supabase.from('custom_classes').insert({
        ...payload, created_by: auth.user?.id ?? null,
      }).select('id').single()
      if (error || !data) { savingCustomClass.value = false; return }
      customClassId = data.id
    }

    await supabase.from('custom_class_schedules').insert(
      classSlots.value.map(slot => ({ custom_class_id: customClassId, ...slot })),
    )
    savingCustomClass.value = false

    // Al crear, el correo con el link de pago lo manda la Edge Function de una vez (necesita
    // el secreto de Resend) — al editar, no se reenvía solo; el admin usa "Reenviar correo"
    // en la lista si el estudiante necesita ver los datos actualizados.
    if (!editingCustomClassId.value) {
      const { data: notifyData } = await supabase.functions.invoke<{ ok: boolean; checkoutUrl: string }>(
        'custom-class-notify', { body: { customClassId } },
      )
      createdCheckoutUrl.value = notifyData?.checkoutUrl ?? `${window.location.origin}/checkout-clase/${customClassId}`
    }

    await loadSessions()
    closeSessionForm()
    return
  }

  if (!newSession.value.course_id) return
  const rows = classSlots.value.map(slot => ({
    course_id:  newSession.value.course_id,
    starts_at:  new Date(`${slot.class_date}T${slot.start_time}`).toISOString(),
    ends_at:    new Date(`${slot.class_date}T${slot.end_time}`).toISOString(),
    meet_link:  newSession.value.meet_link || null,
    platform:   newSession.value.platform,
  }))
  await supabase.from('sessions').insert(rows)
  await loadSessions()
  closeSessionForm()
}

async function deleteSession(id: string) {
  if (!supabase || !confirm('¿Eliminar esta clase?')) return
  await supabase.from('sessions').delete().eq('id', id)
  sessions.value = sessions.value.filter(s => s.id !== id)
}

async function resendCustomClassInvite(id: string) {
  if (!supabase) return
  await supabase.functions.invoke('custom-class-notify', { body: { customClassId: id } })
}

async function deleteCustomClass(id: string) {
  if (!supabase || !confirm('¿Eliminar esta clase personalizada?')) return
  await supabase.from('custom_classes').delete().eq('id', id)
  customClasses.value = customClasses.value.filter(c => c.id !== id)
}

function copyCheckoutUrl() {
  if (createdCheckoutUrl.value) navigator.clipboard.writeText(createdCheckoutUrl.value)
}

// ── Courses management ───────────────────────────────────────────────────
const coursesLoading   = ref(false)
const showCourseModal  = ref(false)
const isCreatingCourse = ref(false)
const editingCourse    = ref<Course | null>(null)
const courseForm       = ref({ title: '', description: '', level: 'beginner', price: 0, currency: 'COP', price_usd: null as number | null, is_active: true, end_date: null as string | null })
const levelOptions = [
  { value: 'beginner', label: 'Básico' },
  { value: 'intermediate', label: 'Intermedio' },
  { value: 'advanced', label: 'Avanzado' },
]
const currencyOptions = [
  { value: 'COP', label: 'COP' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
]
const coverFile        = ref<File | null>(null)
const coverPreview     = ref<string | null>(null)
const savingCourse     = ref(false)

type ScheduleSlot = { class_date: string; start_time: string; end_time: string }
const courseScheduleSlots = ref<ScheduleSlot[]>([])

async function loadCourseSchedules(courseId: string) {
  if (!supabase) return
  const { data } = await supabase
    .from('course_schedules')
    .select('*')
    .eq('course_id', courseId)
    .order('class_date')
  courseScheduleSlots.value = (data ?? []).map(s => ({
    class_date:  s.class_date,
    start_time:  s.start_time.slice(0, 5),
    end_time:    s.end_time ? s.end_time.slice(0, 5) : '',
  }))
}

async function loadCoursesAdmin() {
  if (!supabase) return
  coursesLoading.value = true
  const { data } = await supabase.from('courses').select('*').order('created_at')
  courses.value        = (data ?? []) as Course[]
  coursesLoading.value = false
}

function closeCourseModal() {
  showCourseModal.value     = false
  isCreatingCourse.value    = false
  editingCourse.value       = null
  coverFile.value           = null
  coverPreview.value        = null
  courseScheduleSlots.value = []
}

function startNewCourse() {
  isCreatingCourse.value    = true
  editingCourse.value       = null
  courseForm.value          = { title: '', description: '', level: 'beginner', price: 0, currency: 'COP', price_usd: null, is_active: true, end_date: null }
  coverFile.value           = null
  coverPreview.value        = null
  courseScheduleSlots.value = []
  showCourseModal.value     = true
}

async function startEditCourse(c: Course) {
  isCreatingCourse.value = false
  editingCourse.value    = c
  courseForm.value       = {
    title:       c.title,
    description: c.description ?? '',
    level:       c.level,
    price:       c.price,
    currency:    c.currency,
    price_usd:   c.price_usd,
    is_active:   c.is_active,
    end_date:    c.end_date,
  }
  coverFile.value       = null
  coverPreview.value    = c.cover_url
  showCourseModal.value = true
  await loadCourseSchedules(c.id)
}

async function onCoverChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  coverPreview.value = URL.createObjectURL(file)
  coverFile.value    = await optimizeImage(file, { maxWidth: 900, maxHeight: 500, quality: 0.80 })
}

async function saveCourse() {
  if (!supabase) return
  savingCourse.value = true

  let courseId: string | null = null

  if (isCreatingCourse.value) {
    const { data, error } = await supabase.from('courses').insert({
      title:       courseForm.value.title,
      description: courseForm.value.description || null,
      level:       courseForm.value.level,
      price:       courseForm.value.price,
      currency:    courseForm.value.currency,
      price_usd:   courseForm.value.price_usd || null,
      is_active:   courseForm.value.is_active,
      end_date:    courseForm.value.end_date || null,
    }).select().single()

    if (!error && data) {
      courseId = data.id
      let cover_url: string | null = null
      if (coverFile.value) {
        const ext  = coverFile.value.name.split('.').pop()
        const path = `${data.id}.${ext}`
        const { error: upErr } = await supabase.storage
          .from('course-covers')
          .upload(path, coverFile.value, { upsert: true, contentType: coverFile.value.type })
        if (!upErr) {
          const { data: urlData } = supabase.storage.from('course-covers').getPublicUrl(path)
          cover_url = urlData.publicUrl
          await supabase.from('courses').update({ cover_url }).eq('id', data.id)
        }
      }
      courses.value.push({ ...(data as Course), cover_url })
    }
  } else if (editingCourse.value) {
    courseId = editingCourse.value.id
    let cover_url = editingCourse.value.cover_url

    if (coverFile.value) {
      const ext  = coverFile.value.name.split('.').pop()
      const path = `${editingCourse.value.id}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('course-covers')
        .upload(path, coverFile.value, { upsert: true, contentType: coverFile.value.type })
      if (!upErr) {
        const { data: urlData } = supabase.storage.from('course-covers').getPublicUrl(path)
        cover_url = urlData.publicUrl
      }
    }

    await supabase.from('courses').update({
      title:       courseForm.value.title,
      description: courseForm.value.description || null,
      level:       courseForm.value.level,
      price:       courseForm.value.price,
      currency:    courseForm.value.currency,
      price_usd:   courseForm.value.price_usd || null,
      is_active:   courseForm.value.is_active,
      end_date:    courseForm.value.end_date || null,
      cover_url,
    }).eq('id', editingCourse.value.id)

    const idx = courses.value.findIndex(c => c.id === editingCourse.value!.id)
    if (idx !== -1) courses.value[idx] = { ...courses.value[idx], ...courseForm.value, cover_url }
  }

  if (courseId) {
    await supabase.from('course_schedules').delete().eq('course_id', courseId)
    const rows = courseScheduleSlots.value
      .filter(s => s.class_date && s.start_time)
      .map(s => ({
        course_id:  courseId as string,
        class_date: s.class_date,
        start_time: s.start_time,
        end_time:   s.end_time || null,
      }))
    if (rows.length > 0) await supabase.from('course_schedules').insert(rows)
  }

  savingCourse.value = false
  closeCourseModal()
}

async function toggleCourse(course: Course) {
  if (!supabase) return
  await supabase.from('courses').update({ is_active: !course.is_active }).eq('id', course.id)
  course.is_active = !course.is_active
}

async function deleteCourse(id: string) {
  if (!supabase) return
  if (!confirm('¿Eliminar este curso? También se eliminarán sus clases programadas y las suscripciones asociadas.')) return
  await supabase.from('courses').delete().eq('id', id)
  courses.value = courses.value.filter(c => c.id !== id)
}

// ── Group Classes ────────────────────────────────────────────────────────
type GroupClass = {
  id: string; title: string; description: string | null
  slug: string; is_active: boolean; created_at: string; course_id: string | null
}

const groupClasses        = ref<GroupClass[]>([])
const groupClassesLoading = ref(false)
const showNewClass        = ref(false)
const savingClass         = ref(false)
const copiedSlug          = ref<string | null>(null)

const newClass = ref({ title: '', description: '', slug: '', course_id: '' })

function toSlug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

async function loadGroupClasses() {
  if (!supabase) return
  groupClassesLoading.value = true
  const { data } = await supabase
    .from('group_classes')
    .select('*')
    .order('created_at', { ascending: false })
  groupClasses.value        = (data ?? []) as GroupClass[]
  groupClassesLoading.value = false
}

async function createGroupClass() {
  if (!supabase || !newClass.value.title) return
  savingClass.value = true
  const slug = newClass.value.slug || toSlug(newClass.value.title) + '-' + Math.random().toString(36).slice(2, 6)
  const { data } = await supabase
    .from('group_classes')
    .insert({
      title:       newClass.value.title,
      description: newClass.value.description || null,
      slug,
      course_id:   newClass.value.course_id || null,
    })
    .select()
    .single()
  if (data) groupClasses.value.unshift(data as GroupClass)
  savingClass.value = false
  showNewClass.value = false
  newClass.value = { title: '', description: '', slug: '', course_id: '' }
}

async function toggleGroupClass(gc: GroupClass) {
  if (!supabase) return
  await supabase.from('group_classes').update({ is_active: !gc.is_active }).eq('id', gc.id)
  gc.is_active = !gc.is_active
}

async function deleteGroupClass(id: string) {
  if (!supabase || !confirm('¿Eliminar esta clase grupal?')) return
  await supabase.from('group_classes').delete().eq('id', id)
  groupClasses.value = groupClasses.value.filter(c => c.id !== id)
}

function classJoinUrl(slug: string) {
  return `${window.location.origin}/clase/${slug}`
}

async function copyLink(slug: string) {
  await navigator.clipboard.writeText(classJoinUrl(slug))
  copiedSlug.value = slug
  setTimeout(() => { copiedSlug.value = null }, 2000)
}

// ── Utils ─────────────────────────────────────────────────────────────────
const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin', instructor: 'Instructor', estudiante: 'Estudiante',
}
const ROLE_COLORS: Record<string, string> = {
  admin:       'bg-red-50 text-red-600 border-red-200',
  instructor:  'bg-blue-50 text-blue-600 border-blue-200',
  estudiante:  'bg-emerald-50 text-brand-teal border-brand-mint/40',
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}
function fmtCOP(n: number) {
  return '$' + Number(n).toLocaleString('es-CO') + ' COP'
}

// Resumen compacto de una clase personalizada con varias fechas: la más próxima + cuántas más.
function scheduleSummary(schedules: { class_date: string; start_time: string }[]) {
  if (schedules.length === 0) return 'Sin fechas'
  const sorted = [...schedules].sort((a, b) => a.class_date.localeCompare(b.class_date))
  const first = fmtDate(`${sorted[0].class_date}T${sorted[0].start_time}`)
  return sorted.length > 1 ? `${first} (+${sorted.length - 1} más)` : first
}

// ── Init ─────────────────────────────────────────────────────────────────
// ── Instructors ──────────────────────────────────────────────────────────
type Instructor = {
  id: string; full_name: string; bio: string | null; specialty: string | null
  photo_url: string | null; instagram_url: string | null; youtube_url: string | null
  is_active: boolean; display_order: number; created_at: string
}
type ClaseTier = {
  id: string; name: string; sessions_count: number; description: string | null
  price: number; price_usd: number | null; currency: string
  featured: boolean; display_order: number; is_active: boolean; created_at: string
}

const instructors          = ref<Instructor[]>([])
const instructorsLoading   = ref(false)
const showInstructorForm   = ref(false)
const isCreatingInstructor = ref(true)
const savingInstructor     = ref(false)
const editingInstructor    = ref<Instructor | null>(null)

const instructorForm = ref({
  full_name: '', bio: '', specialty: '',
  instagram_url: '', youtube_url: '', display_order: 0,
})

const instrPhotoFile    = ref<File | null>(null)
const instrPhotoPreview = ref<string | null>(null)

async function onInstrPhotoChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  instrPhotoPreview.value = URL.createObjectURL(file)
  instrPhotoFile.value    = await optimizeImage(file, { maxWidth: 600, maxHeight: 600, quality: 0.85 })
}

async function uploadInstrPhoto(instructorId: string): Promise<string | null> {
  if (!supabase || !instrPhotoFile.value) return null
  const ext  = instrPhotoFile.value.name.split('.').pop()
  const path = `${instructorId}/photo.${ext}`
  await supabase.storage.from('instructor-photos')
    .upload(path, instrPhotoFile.value, { upsert: true, contentType: instrPhotoFile.value.type })
  const { data } = supabase.storage.from('instructor-photos').getPublicUrl(path)
  return data.publicUrl
}

async function loadInstructors() {
  if (!supabase) return
  instructorsLoading.value = true
  const { data } = await supabase
    .from('instructors').select('*').order('display_order').order('created_at')
  instructors.value        = (data ?? []) as Instructor[]
  instructorsLoading.value = false
}

function closeInstructorForm() {
  showInstructorForm.value   = false
  isCreatingInstructor.value = true
  editingInstructor.value    = null
  instructorForm.value       = { full_name: '', bio: '', specialty: '', instagram_url: '', youtube_url: '', display_order: 0 }
  instrPhotoFile.value       = null
  instrPhotoPreview.value    = null
}

function startNewInstructor() {
  isCreatingInstructor.value = true
  editingInstructor.value    = null
  instructorForm.value       = { full_name: '', bio: '', specialty: '', instagram_url: '', youtube_url: '', display_order: 0 }
  instrPhotoFile.value       = null
  instrPhotoPreview.value    = null
  showInstructorForm.value   = true
}

function toggleNewInstructorForm() {
  if (showInstructorForm.value && isCreatingInstructor.value) closeInstructorForm()
  else startNewInstructor()
}

function startEditInstructor(inst: Instructor) {
  isCreatingInstructor.value = false
  editingInstructor.value    = inst
  instructorForm.value       = {
    full_name:     inst.full_name,
    bio:           inst.bio ?? '',
    specialty:     inst.specialty ?? '',
    instagram_url: inst.instagram_url ?? '',
    youtube_url:   inst.youtube_url ?? '',
    display_order: inst.display_order,
  }
  instrPhotoFile.value     = null
  instrPhotoPreview.value  = inst.photo_url
  showInstructorForm.value = true
}

async function saveInstructor() {
  if (!supabase || !instructorForm.value.full_name) return
  savingInstructor.value = true

  if (isCreatingInstructor.value) {
    const { data } = await supabase.from('instructors').insert({
      full_name:     instructorForm.value.full_name,
      bio:           instructorForm.value.bio || null,
      specialty:     instructorForm.value.specialty || null,
      instagram_url: instructorForm.value.instagram_url || null,
      youtube_url:   instructorForm.value.youtube_url || null,
      display_order: instructorForm.value.display_order,
    }).select().single()
    if (data) {
      const photo_url = await uploadInstrPhoto(data.id)
      if (photo_url) {
        await supabase.from('instructors').update({ photo_url }).eq('id', data.id)
        data.photo_url = photo_url
      }
      instructors.value.push(data as Instructor)
    }
  } else if (editingInstructor.value) {
    let photo_url = editingInstructor.value.photo_url
    if (instrPhotoFile.value) {
      const uploaded = await uploadInstrPhoto(editingInstructor.value.id)
      if (uploaded) photo_url = uploaded
    }
    await supabase.from('instructors').update({
      full_name:     instructorForm.value.full_name,
      bio:           instructorForm.value.bio || null,
      specialty:     instructorForm.value.specialty || null,
      instagram_url: instructorForm.value.instagram_url || null,
      youtube_url:   instructorForm.value.youtube_url || null,
      display_order: instructorForm.value.display_order,
      photo_url,
    }).eq('id', editingInstructor.value.id)

    const idx = instructors.value.findIndex(i => i.id === editingInstructor.value!.id)
    if (idx !== -1) instructors.value[idx] = { ...instructors.value[idx], ...instructorForm.value, photo_url }
  }

  savingInstructor.value = false
  closeInstructorForm()
}

async function toggleInstructor(inst: Instructor) {
  if (!supabase) return
  await supabase.from('instructors').update({ is_active: !inst.is_active }).eq('id', inst.id)
  inst.is_active = !inst.is_active
}

async function deleteInstructor(id: string) {
  if (!supabase || !confirm('¿Eliminar esta instructora?')) return
  await supabase.from('instructors').delete().eq('id', id)
  instructors.value = instructors.value.filter(i => i.id !== id)
}

// ── Técnicas y enfoques ──────────────────────────────────────────────────
type TechniqueItemRow = {
  id: string; group_id: string; icon_name: string; title: string; display_order: number
}
type TechniqueGroupRow = {
  id: string; name: string; description: string | null
  display_order: number; is_active: boolean; created_at: string
  items: TechniqueItemRow[]
}

const techniqueGroups        = ref<TechniqueGroupRow[]>([])
const techniqueGroupsLoading = ref(false)
const showGroupForm          = ref(false)
const isCreatingGroup        = ref(true)
const savingGroup            = ref(false)
const editingGroup           = ref<TechniqueGroupRow | null>(null)

const groupForm = ref({ name: '', description: '', display_order: 0, is_active: true })

type GroupItemSlot = { icon_name: string; title: string }
const groupItemSlots = ref<GroupItemSlot[]>([])

async function loadTechniqueGroups() {
  if (!supabase) return
  techniqueGroupsLoading.value = true
  const { data } = await supabase
    .from('technique_groups')
    .select('*, items:technique_items(*)')
    .order('display_order')
    .order('display_order', { referencedTable: 'technique_items' })
  techniqueGroups.value        = (data ?? []) as unknown as TechniqueGroupRow[]
  techniqueGroupsLoading.value = false
}

function closeGroupForm() {
  showGroupForm.value   = false
  isCreatingGroup.value = true
  editingGroup.value    = null
  groupForm.value       = { name: '', description: '', display_order: 0, is_active: true }
  groupItemSlots.value  = []
}

function startNewGroup() {
  isCreatingGroup.value = true
  editingGroup.value    = null
  groupForm.value       = { name: '', description: '', display_order: 0, is_active: true }
  groupItemSlots.value  = [{ icon_name: 'IconTarget', title: '' }]
  showGroupForm.value   = true
}

function toggleNewGroupForm() {
  if (showGroupForm.value && isCreatingGroup.value) closeGroupForm()
  else startNewGroup()
}

function startEditGroup(group: TechniqueGroupRow) {
  isCreatingGroup.value = false
  editingGroup.value    = group
  groupForm.value       = {
    name:          group.name,
    description:   group.description ?? '',
    display_order: group.display_order,
    is_active:     group.is_active,
  }
  groupItemSlots.value = group.items.map(i => ({ icon_name: i.icon_name, title: i.title }))
  showGroupForm.value  = true
}

function addGroupItemSlot() {
  groupItemSlots.value.push({ icon_name: 'IconTarget', title: '' })
}

function removeGroupItemSlot(index: number) {
  groupItemSlots.value.splice(index, 1)
}

async function saveGroup() {
  if (!supabase || !groupForm.value.name) return
  savingGroup.value = true

  const validItems = groupItemSlots.value.filter(i => i.title.trim())

  let groupId = editingGroup.value?.id ?? null

  if (isCreatingGroup.value) {
    const { data, error } = await supabase.from('technique_groups').insert({
      name:          groupForm.value.name,
      description:   groupForm.value.description || null,
      display_order: groupForm.value.display_order,
      is_active:     groupForm.value.is_active,
    }).select().single()
    if (error || !data) { savingGroup.value = false; return }
    groupId = data.id
  } else if (editingGroup.value) {
    groupId = editingGroup.value.id
    await supabase.from('technique_groups').update({
      name:          groupForm.value.name,
      description:   groupForm.value.description || null,
      display_order: groupForm.value.display_order,
      is_active:     groupForm.value.is_active,
    }).eq('id', groupId)
  }

  if (groupId) {
    // Reemplazamos los items completos — más simple y seguro que reconciliar uno por uno.
    await supabase.from('technique_items').delete().eq('group_id', groupId)
    if (validItems.length > 0) {
      await supabase.from('technique_items').insert(
        validItems.map((item, idx) => ({
          group_id:       groupId as string,
          icon_name:      item.icon_name,
          title:          item.title,
          display_order:  idx,
        })),
      )
    }
  }

  savingGroup.value = false
  closeGroupForm()
  await loadTechniqueGroups()
}

async function toggleGroup(group: TechniqueGroupRow) {
  if (!supabase) return
  await supabase.from('technique_groups').update({ is_active: !group.is_active }).eq('id', group.id)
  group.is_active = !group.is_active
}

async function deleteGroup(id: string) {
  if (!supabase || !confirm('¿Eliminar este grupo de técnicas? También se eliminarán sus técnicas asociadas.')) return
  await supabase.from('technique_groups').delete().eq('id', id)
  techniqueGroups.value = techniqueGroups.value.filter(g => g.id !== id)
}

// ── Clase Personalizada (tiers) ──────────────────────────────────────────
const claseTiers        = ref<ClaseTier[]>([])
const claseTiersLoading  = ref(false)
const showTierForm      = ref(false)
const isCreatingTier     = ref(true)
const savingTier         = ref(false)
const editingTier        = ref<ClaseTier | null>(null)

const tierForm = ref({
  name: '', sessions_count: 1, description: '',
  price: 0, price_usd: null as number | null, currency: 'COP',
  featured: false, display_order: 0,
})

async function loadClaseTiers() {
  if (!supabase) return
  claseTiersLoading.value = true
  const { data } = await supabase
    .from('custom_class_tiers').select('*').order('display_order').order('created_at')
  claseTiers.value = (data ?? []) as ClaseTier[]
  claseTiersLoading.value = false
}

function closeTierForm() {
  showTierForm.value  = false
  isCreatingTier.value = true
  editingTier.value    = null
  tierForm.value       = { name: '', sessions_count: 1, description: '', price: 0, price_usd: null, currency: 'COP', featured: false, display_order: 0 }
}

function startNewTier() {
  isCreatingTier.value = true
  editingTier.value    = null
  tierForm.value       = { name: '', sessions_count: 1, description: '', price: 0, price_usd: null, currency: 'COP', featured: false, display_order: 0 }
  showTierForm.value   = true
}

function toggleNewTierForm() {
  if (showTierForm.value && isCreatingTier.value) closeTierForm()
  else startNewTier()
}

function startEditTier(tier: ClaseTier) {
  isCreatingTier.value = false
  editingTier.value    = tier
  tierForm.value       = {
    name:           tier.name,
    sessions_count: tier.sessions_count,
    description:    tier.description ?? '',
    price:          tier.price,
    price_usd:      tier.price_usd,
    currency:       tier.currency,
    featured:       tier.featured,
    display_order:  tier.display_order,
  }
  showTierForm.value = true
}

async function saveTier() {
  if (!supabase || !tierForm.value.name || !tierForm.value.sessions_count) return
  savingTier.value = true

  if (isCreatingTier.value) {
    const { data } = await supabase.from('custom_class_tiers').insert({
      name:           tierForm.value.name,
      sessions_count: tierForm.value.sessions_count,
      description:    tierForm.value.description || null,
      price:          tierForm.value.price,
      price_usd:      tierForm.value.price_usd,
      currency:       tierForm.value.currency,
      featured:       tierForm.value.featured,
      display_order:  tierForm.value.display_order,
    }).select().single()
    if (data) claseTiers.value.push(data as ClaseTier)
  } else if (editingTier.value) {
    await supabase.from('custom_class_tiers').update({
      name:           tierForm.value.name,
      sessions_count: tierForm.value.sessions_count,
      description:    tierForm.value.description || null,
      price:          tierForm.value.price,
      price_usd:      tierForm.value.price_usd,
      currency:       tierForm.value.currency,
      featured:       tierForm.value.featured,
      display_order:  tierForm.value.display_order,
    }).eq('id', editingTier.value.id)

    const idx = claseTiers.value.findIndex(t => t.id === editingTier.value!.id)
    if (idx !== -1) claseTiers.value[idx] = { ...claseTiers.value[idx], ...tierForm.value }
  }

  savingTier.value = false
  closeTierForm()
}

async function toggleTier(tier: ClaseTier) {
  if (!supabase) return
  await supabase.from('custom_class_tiers').update({ is_active: !tier.is_active }).eq('id', tier.id)
  tier.is_active = !tier.is_active
}

async function deleteTier(id: string) {
  if (!supabase || !confirm('¿Eliminar este plan?')) return
  await supabase.from('custom_class_tiers').delete().eq('id', id)
  claseTiers.value = claseTiers.value.filter(t => t.id !== id)
}

// ── Clase Personalizada — contenido de la página (encabezado + pasos) ────
type CustomClassPageRow = {
  id: string; eyebrow: string; title: string; title_highlight: string
  subtitle: string; badge_text: string
}
type CustomClassStepRow = {
  id: string; title: string; body: string; topics: string[] | null
  show_whatsapp: boolean; display_order: number
}

const customClassPageRow    = ref<CustomClassPageRow | null>(null)
const customClassContentLoading = ref(false)
const savingClassPageForm   = ref(false)
const classPageForm = ref({ eyebrow: '', title: '', title_highlight: '', subtitle: '', badge_text: '' })

const classSteps          = ref<CustomClassStepRow[]>([])
const showStepForm        = ref(false)
const isCreatingStep      = ref(true)
const savingStep          = ref(false)
const editingStep         = ref<CustomClassStepRow | null>(null)
const stepForm = ref({ title: '', body: '', topics_text: '', show_whatsapp: false, display_order: 0 })

async function loadCustomClassContent() {
  if (!supabase) return
  customClassContentLoading.value = true
  const [{ data: pageData }, { data: stepsData }] = await Promise.all([
    supabase.from('custom_class_page').select('*').limit(1).maybeSingle(),
    supabase.from('custom_class_steps').select('*').order('display_order'),
  ])
  customClassPageRow.value = pageData
  if (pageData) {
    classPageForm.value = {
      eyebrow:         pageData.eyebrow,
      title:           pageData.title,
      title_highlight: pageData.title_highlight,
      subtitle:        pageData.subtitle,
      badge_text:      pageData.badge_text,
    }
  }
  classSteps.value = (stepsData ?? []) as CustomClassStepRow[]
  customClassContentLoading.value = false
}

async function saveClassPageForm() {
  if (!supabase || !customClassPageRow.value) return
  savingClassPageForm.value = true
  await supabase.from('custom_class_page').update({
    eyebrow:         classPageForm.value.eyebrow,
    title:           classPageForm.value.title,
    title_highlight: classPageForm.value.title_highlight,
    subtitle:        classPageForm.value.subtitle,
    badge_text:      classPageForm.value.badge_text,
    updated_at:      new Date().toISOString(),
  }).eq('id', customClassPageRow.value.id)
  savingClassPageForm.value = false
}

function closeStepForm() {
  showStepForm.value   = false
  isCreatingStep.value = true
  editingStep.value    = null
  stepForm.value       = { title: '', body: '', topics_text: '', show_whatsapp: false, display_order: 0 }
}

function startNewStep() {
  isCreatingStep.value = true
  editingStep.value    = null
  stepForm.value       = { title: '', body: '', topics_text: '', show_whatsapp: false, display_order: classSteps.value.length }
  showStepForm.value   = true
}

function toggleNewStepForm() {
  if (showStepForm.value && isCreatingStep.value) closeStepForm()
  else startNewStep()
}

function startEditStep(step: CustomClassStepRow) {
  isCreatingStep.value = false
  editingStep.value    = step
  stepForm.value       = {
    title:          step.title,
    body:           step.body,
    topics_text:    (step.topics ?? []).join(', '),
    show_whatsapp:  step.show_whatsapp,
    display_order:  step.display_order,
  }
  showStepForm.value = true
}

async function saveStep() {
  if (!supabase || !stepForm.value.title || !stepForm.value.body) return
  savingStep.value = true

  const topics = stepForm.value.topics_text
    .split(',').map(t => t.trim()).filter(Boolean)

  const payload = {
    title:          stepForm.value.title,
    body:           stepForm.value.body,
    topics:         topics.length > 0 ? topics : null,
    show_whatsapp:  stepForm.value.show_whatsapp,
    display_order:  stepForm.value.display_order,
  }

  if (isCreatingStep.value) {
    const { data } = await supabase.from('custom_class_steps').insert(payload).select().single()
    if (data) classSteps.value.push(data as CustomClassStepRow)
  } else if (editingStep.value) {
    await supabase.from('custom_class_steps').update(payload).eq('id', editingStep.value.id)
    const idx = classSteps.value.findIndex(s => s.id === editingStep.value!.id)
    if (idx !== -1) classSteps.value[idx] = { ...classSteps.value[idx], ...payload }
  }

  classSteps.value.sort((a, b) => a.display_order - b.display_order)
  savingStep.value = false
  closeStepForm()
}

async function deleteStep(id: string) {
  if (!supabase || !confirm('¿Eliminar este paso?')) return
  await supabase.from('custom_class_steps').delete().eq('id', id)
  classSteps.value = classSteps.value.filter(s => s.id !== id)
}

// ── Materials (Tienda) ───────────────────────────────────────────────────
const materials           = ref<Material[]>([])
const materialsLoading    = ref(false)
const showMaterialModal   = ref(false)
const isCreatingMaterial  = ref(true)
const editingMaterial     = ref<Material | null>(null)
const savingMaterial      = ref(false)
const generatingPreviewId = ref<string | null>(null)

const materialForm = ref({
  title: '', description: '', price: 0, currency: 'COP', price_usd: null as number | null,
  preview_pages: 2, is_active: true,
})

const materialCoverFile    = ref<File | null>(null)
const materialCoverPreview = ref<string | null>(null)
const materialPdfFile      = ref<File | null>(null)
const materialPdfName      = ref<string | null>(null)

function fmtBytes(n: number | null) {
  if (!n) return ''
  const mb = n / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
}

async function loadMaterials() {
  if (!supabase) return
  materialsLoading.value = true
  const { data } = await supabase.from('materials').select('*').order('created_at')
  materials.value        = (data ?? []) as Material[]
  materialsLoading.value = false
}

function closeMaterialModal() {
  showMaterialModal.value    = false
  isCreatingMaterial.value   = true
  editingMaterial.value      = null
  materialCoverFile.value    = null
  materialCoverPreview.value = null
  materialPdfFile.value      = null
  materialPdfName.value      = null
}

function startNewMaterial() {
  isCreatingMaterial.value   = true
  editingMaterial.value      = null
  materialForm.value         = { title: '', description: '', price: 0, currency: 'COP', price_usd: null, preview_pages: 2, is_active: true }
  materialCoverFile.value    = null
  materialCoverPreview.value = null
  materialPdfFile.value      = null
  materialPdfName.value      = null
  showMaterialModal.value    = true
}

function startEditMaterial(m: Material) {
  isCreatingMaterial.value   = false
  editingMaterial.value      = m
  materialForm.value         = {
    title:         m.title,
    description:   m.description ?? '',
    price:         m.price,
    currency:      m.currency,
    price_usd:     m.price_usd,
    preview_pages: m.preview_pages,
    is_active:     m.is_active,
  }
  materialCoverFile.value    = null
  materialCoverPreview.value = m.cover_url
  materialPdfFile.value      = null
  materialPdfName.value      = m.file_path ? m.file_path.split('/').pop() ?? 'archivo.pdf' : null
  showMaterialModal.value    = true
}

async function onMaterialCoverChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  materialCoverPreview.value = URL.createObjectURL(file)
  materialCoverFile.value    = await optimizeImage(file, { maxWidth: 900, maxHeight: 500, quality: 0.80 })
}

function onMaterialPdfChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.type !== 'application/pdf') {
    alert('El archivo debe ser un PDF.')
    return
  }
  materialPdfFile.value = file
  materialPdfName.value = file.name
}

async function generateMaterialPreview(materialId: string) {
  if (!supabase) return
  generatingPreviewId.value = materialId

  const idx = materials.value.findIndex(m => m.id === materialId)
  if (idx !== -1) materials.value[idx].preview_status = 'pending'

  const { data, error } = await supabase.functions.invoke('generate-material-preview', {
    body: { material_id: materialId },
  })
  generatingPreviewId.value = null

  if (error || !data?.preview_url) {
    if (idx !== -1) materials.value[idx].preview_status = 'error'
    if (editingMaterial.value?.id === materialId) editingMaterial.value.preview_status = 'error'
    return
  }

  if (idx !== -1) {
    materials.value[idx].preview_url    = data.preview_url
    materials.value[idx].page_count     = data.page_count
    materials.value[idx].preview_status = 'ready'
  }
  if (editingMaterial.value?.id === materialId) {
    editingMaterial.value.preview_url    = data.preview_url
    editingMaterial.value.page_count     = data.page_count
    editingMaterial.value.preview_status = 'ready'
  }
}

async function saveMaterial() {
  if (!supabase || !materialForm.value.title) return
  savingMaterial.value = true

  let materialId = editingMaterial.value?.id ?? null

  if (isCreatingMaterial.value) {
    const { data, error } = await supabase.from('materials').insert({
      title:         materialForm.value.title,
      description:   materialForm.value.description || null,
      price:         materialForm.value.price,
      currency:      materialForm.value.currency,
      price_usd:     materialForm.value.price_usd || null,
      preview_pages: materialForm.value.preview_pages,
      is_active:     materialForm.value.is_active,
    }).select().single()

    if (error || !data) { savingMaterial.value = false; return }
    materialId = data.id
    materials.value.push(data as Material)
  } else if (editingMaterial.value) {
    await supabase.from('materials').update({
      title:         materialForm.value.title,
      description:   materialForm.value.description || null,
      price:         materialForm.value.price,
      currency:      materialForm.value.currency,
      price_usd:     materialForm.value.price_usd || null,
      preview_pages: materialForm.value.preview_pages,
      is_active:     materialForm.value.is_active,
    }).eq('id', editingMaterial.value.id)

    const idx = materials.value.findIndex(m => m.id === editingMaterial.value!.id)
    if (idx !== -1) materials.value[idx] = { ...materials.value[idx], ...materialForm.value }
  }

  if (materialId) {
    if (materialCoverFile.value) {
      const ext  = materialCoverFile.value.name.split('.').pop()
      const path = `${materialId}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('material-covers')
        .upload(path, materialCoverFile.value, { upsert: true, contentType: materialCoverFile.value.type })
      if (!upErr) {
        const { data: urlData } = supabase.storage.from('material-covers').getPublicUrl(path)
        await supabase.from('materials').update({ cover_url: urlData.publicUrl }).eq('id', materialId)
        const idx = materials.value.findIndex(m => m.id === materialId)
        if (idx !== -1) materials.value[idx].cover_url = urlData.publicUrl
      }
    }

    if (materialPdfFile.value) {
      const path = `${materialId}/original.pdf`
      const { error: upErr } = await supabase.storage
        .from('materials')
        .upload(path, materialPdfFile.value, { upsert: true, contentType: 'application/pdf' })
      if (!upErr) {
        await supabase.from('materials').update({
          file_path:       path,
          file_size_bytes: materialPdfFile.value.size,
          preview_status:  'pending',
        }).eq('id', materialId)
        const idx = materials.value.findIndex(m => m.id === materialId)
        if (idx !== -1) {
          materials.value[idx].file_path       = path
          materials.value[idx].file_size_bytes = materialPdfFile.value.size
          materials.value[idx].preview_status  = 'pending'
        }
        await generateMaterialPreview(materialId)
      }
    }
  }

  savingMaterial.value = false
  closeMaterialModal()
}

async function toggleMaterial(m: Material) {
  if (!supabase) return
  await supabase.from('materials').update({ is_active: !m.is_active }).eq('id', m.id)
  m.is_active = !m.is_active
}

async function deleteMaterial(id: string) {
  if (!supabase) return
  if (!confirm('¿Eliminar este material? Quienes ya lo compraron perderán el acceso.')) return
  await supabase.from('materials').delete().eq('id', id)
  materials.value = materials.value.filter(m => m.id !== id)
}

// ── Configuración (contacto + páginas legales) ───────────────────────────
type SiteSettingsRow = {
  id: string; whatsapp_number: string; contact_email: string
  instagram_url: string | null; youtube_url: string | null
}
type LegalPage = { id: string; slug: string; title: string; content: string }

const siteSettingsRow   = ref<SiteSettingsRow | null>(null)
const settingsLoading   = ref(false)
const savingSettings    = ref(false)
const settingsForm      = ref({ whatsapp_number: '', contact_email: '', instagram_url: '', youtube_url: '' })

const legalPages        = ref<LegalPage[]>([])
const legalPagesLoading = ref(false)
const savingLegalSlug   = ref<string | null>(null)

async function loadSettings() {
  if (!supabase) return
  settingsLoading.value = true
  const { data } = await supabase.from('site_settings').select('*').limit(1).maybeSingle()
  siteSettingsRow.value = data
  if (data) {
    settingsForm.value = {
      whatsapp_number: data.whatsapp_number,
      contact_email:   data.contact_email,
      instagram_url:   data.instagram_url ?? '',
      youtube_url:     data.youtube_url ?? '',
    }
  }
  settingsLoading.value = false
}

async function saveSettings() {
  if (!supabase || !siteSettingsRow.value) return
  savingSettings.value = true
  await supabase.from('site_settings').update({
    whatsapp_number: settingsForm.value.whatsapp_number,
    contact_email:   settingsForm.value.contact_email,
    instagram_url:   settingsForm.value.instagram_url || null,
    youtube_url:     settingsForm.value.youtube_url || null,
    updated_at:      new Date().toISOString(),
  }).eq('id', siteSettingsRow.value.id)
  savingSettings.value = false
}

async function loadLegalPages() {
  if (!supabase) return
  legalPagesLoading.value = true
  const { data } = await supabase.from('legal_pages').select('*').order('slug')
  legalPages.value = (data ?? []) as LegalPage[]
  legalPagesLoading.value = false
}

async function saveLegalPage(page: LegalPage) {
  if (!supabase) return
  savingLegalSlug.value = page.slug
  await supabase.from('legal_pages').update({
    title:      page.title,
    content:    page.content,
    updated_at: new Date().toISOString(),
  }).eq('id', page.id)
  savingLegalSlug.value = null
}

// ── Newsletter (suscriptores) ────────────────────────────────────────────
type NewsletterSubscriber = { id: string; email: string; created_at: string }
const newsletterSubscribers = ref<NewsletterSubscriber[]>([])
const newsletterLoading     = ref(false)

async function loadNewsletterSubscribers() {
  if (!supabase) return
  newsletterLoading.value = true
  const { data } = await supabase
    .from('newsletter_subscribers').select('*').order('created_at', { ascending: false })
  newsletterSubscribers.value = (data ?? []) as NewsletterSubscriber[]
  newsletterLoading.value = false
}

async function deleteNewsletterSubscriber(id: string) {
  if (!supabase || !confirm('¿Quitar este correo de la lista?')) return
  await supabase.from('newsletter_subscribers').delete().eq('id', id)
  newsletterSubscribers.value = newsletterSubscribers.value.filter(s => s.id !== id)
}

async function switchSection(id: string) {
  activeSection.value = id
  if (id === 'dashboard')     { await Promise.all([loadStats(), loadTransactions()]) }
  if (id === 'users')         { await loadUsers() }
  if (id === 'subscriptions') { await loadSubs() }
  if (id === 'payments')      { await loadTransactions() }
  if (id === 'sessions')      { await Promise.all([loadSessions(), loadCourses(), loadStudents()]) }
  if (id === 'courses')       { await loadCoursesAdmin() }
  if (id === 'groupclasses')  { await Promise.all([loadGroupClasses(), loadCourses()]) }
  if (id === 'instructors')   { await loadInstructors() }
  if (id === 'techniques')    { await loadTechniqueGroups() }
  if (id === 'materials')     { await loadMaterials() }
  if (id === 'clasetiers')    { await Promise.all([loadClaseTiers(), loadCustomClassContent()]) }
  if (id === 'settings')      { await Promise.all([loadSettings(), loadLegalPages()]) }
  if (id === 'newsletter')    { await loadNewsletterSubscribers() }
}

onMounted(() => switchSection('dashboard'))
</script>

<template>
  <div class="min-h-screen flex flex-col bg-gray-50">

    <!-- ── TOP NAVBAR ──────────────────────────────────────────────────────── -->
    <header class="sticky top-0 z-40 h-14 bg-white border-b border-gray-100
                   flex items-center justify-between px-4 flex-shrink-0">

      <!-- Left: hamburger (mobile) + logo + badge -->
      <div class="flex items-center gap-2">
        <button @click="toggleDrawer"
                class="md:hidden w-8 h-8 flex items-center justify-center rounded-lg
                       text-gray-500 hover:bg-gray-100 transition-colors">
          <IconX v-if="drawerOpen" :size="20" />
          <IconMenu2 v-else :size="20" />
        </button>
        <AppLogo :height="26" />
        <span class="inline-flex items-center text-[10px] font-bold uppercase tracking-[2px]
                     text-red-500 bg-red-50 border border-red-200 rounded-full px-2.5 py-0.5">
          Admin
        </span>
      </div>

      <!-- Avatar dropdown -->
      <div class="relative">
        <button @click="toggleNavMenu"
                class="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
          <div class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                      flex items-center justify-center text-white text-xs font-bold
                      ring-2 ring-white hover:ring-brand-mint/40 transition-all overflow-hidden">
            <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
            <span v-else>{{ auth.avatarInitial }}</span>
          </div>
          <span class="hidden sm:block text-sm font-medium text-gray-800">{{ auth.displayName }}</span>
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
            <button @click="() => { closeNavMenu(); router.push('/aula') }"
                    class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700
                           hover:bg-gray-50 transition-colors">
              <IconUser :size="15" class="text-gray-400" /> Ir al aula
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

        <!-- Dashboard -->
        <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300 px-3 pt-3 pb-1.5">
          Visión general
        </div>
        <button class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
                :class="activeSection === 'dashboard' ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
                @click="() => { switchSection('dashboard'); closeDrawer() }">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
               :class="activeSection === 'dashboard' ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
            <IconLayoutDashboard :size="15" :class="activeSection === 'dashboard' ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
          </div>
          Dashboard
        </button>

        <!-- Gestión -->
        <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300 px-3 pt-4 pb-1.5">Gestión</div>
        <button v-for="item in nav.filter(n => ['users','subscriptions','payments','sessions'].includes(n.id))" :key="item.id"
                class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
                :class="activeSection === item.id ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
                @click="() => { switchSection(item.id); closeDrawer() }">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
               :class="activeSection === item.id ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
            <component :is="item.icon" :size="15" :class="activeSection === item.id ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
          </div>
          {{ item.label }}
        </button>

        <!-- Contenido -->
        <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300 px-3 pt-4 pb-1.5">Contenido</div>
        <button v-for="item in nav.filter(n => ['courses','groupclasses','instructors','techniques','materials','clasetiers','settings','newsletter'].includes(n.id))" :key="item.id"
                class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
                :class="activeSection === item.id ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
                @click="() => { switchSection(item.id); closeDrawer() }">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
               :class="activeSection === item.id ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
            <component :is="item.icon" :size="15" :class="activeSection === item.id ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
          </div>
          {{ item.label }}
        </button>

        <!-- Ir al inicio / cerrar sesión -->
        <div class="h-px bg-gray-100 my-2 mx-2 mt-4" />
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

      <!-- ── SIDEBAR ──────────────────────────────────────────────────────── -->
      <aside class="w-56 flex-shrink-0 hidden md:flex flex-col bg-white border-r border-gray-100
                    sticky top-14 h-[calc(100vh-56px)] overflow-y-auto py-4 px-2">

        <!-- Branding block -->
        <div class="px-3 pb-3 mb-1 border-b border-gray-100">
          <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-400">Panel de administración</div>
        </div>

        <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300 px-3 pt-3 pb-1.5">
          Visión general
        </div>
        <button class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
                :class="activeSection === 'dashboard'
                  ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
                @click="switchSection('dashboard')">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
               :class="activeSection === 'dashboard' ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
            <IconLayoutDashboard :size="15"
              :class="activeSection === 'dashboard' ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
          </div>
          Dashboard
        </button>

        <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300 px-3 pt-4 pb-1.5">
          Gestión
        </div>
        <button v-for="item in nav.filter(n => ['users','subscriptions','payments','sessions'].includes(n.id))"
                :key="item.id"
                class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
                :class="activeSection === item.id
                  ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
                @click="switchSection(item.id)">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
               :class="activeSection === item.id ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
            <component :is="item.icon" :size="15"
                       :class="activeSection === item.id ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
          </div>
          {{ item.label }}
        </button>

        <div class="text-[10px] font-bold uppercase tracking-[2px] text-gray-300 px-3 pt-4 pb-1.5">
          Contenido
        </div>
        <button v-for="item in nav.filter(n => ['courses','groupclasses','instructors','techniques','materials','clasetiers','settings','newsletter'].includes(n.id))"
                :key="item.id"
                class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 text-left w-full group"
                :class="activeSection === item.id
                  ? 'bg-gradient-to-r from-emerald-50 to-transparent text-gray-900 font-medium'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'"
                @click="switchSection(item.id)">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors"
               :class="activeSection === item.id ? 'bg-emerald-100' : 'group-hover:bg-gray-100'">
            <component :is="item.icon" :size="15"
                       :class="activeSection === item.id ? 'text-brand-teal' : 'text-gray-300 group-hover:text-gray-500'" />
          </div>
          {{ item.label }}
        </button>

      </aside>

      <main class="flex-1 flex flex-col gap-4 min-w-0 px-6 py-6">

          <!-- ── DASHBOARD ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'dashboard'">

            <!-- Section heading -->
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                Panel de <strong class="font-semibold">control</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Resumen general de la plataforma.</p>
            </div>

            <!-- Stat cards -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div class="card p-4 flex items-start gap-3 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100
                            flex items-center justify-center flex-shrink-0">
                  <IconUsers :size="19" class="text-indigo-500" />
                </div>
                <div>
                  <div class="font-display text-2xl font-semibold text-gray-900 leading-none">{{ stats.users }}</div>
                  <div class="text-xs text-gray-400 mt-1.5">Usuarios</div>
                </div>
              </div>
              <div class="card p-4 flex items-start gap-3 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-100
                            flex items-center justify-center flex-shrink-0">
                  <IconCreditCard :size="19" class="text-brand-teal" />
                </div>
                <div>
                  <div class="font-display text-2xl font-semibold text-brand-teal leading-none">{{ stats.activeSubs }}</div>
                  <div class="text-xs text-gray-400 mt-1.5">Suscripciones</div>
                </div>
              </div>
              <div class="card p-4 flex items-start gap-3 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-50 to-orange-100
                            flex items-center justify-center flex-shrink-0">
                  <IconCalendarEvent :size="19" class="text-amber-500" />
                </div>
                <div>
                  <div class="font-display text-2xl font-semibold text-gray-900 leading-none">{{ stats.upcomingSessions }}</div>
                  <div class="text-xs text-gray-400 mt-1.5">Clases próximas</div>
                </div>
              </div>
              <div class="card p-4 flex items-start gap-3 hover:shadow-sm transition-shadow">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-50 to-purple-100
                            flex items-center justify-center flex-shrink-0">
                  <IconCurrencyDollar :size="19" class="text-violet-500" />
                </div>
                <div>
                  <div class="font-display text-lg font-semibold text-gray-900 leading-none mt-0.5">{{ fmtCOP(monthChart.total) }}</div>
                  <div class="text-xs text-gray-400 mt-1.5">Ingresos del mes</div>
                </div>
              </div>
            </div>

            <!-- Revenue chart -->
            <div class="card p-6">
              <div class="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h3 class="font-display text-lg font-medium text-gray-900">Ingresos del mes</h3>
                  <p class="text-xs text-gray-400 mt-0.5">{{ monthLabel }}</p>
                </div>
                <div class="text-right">
                  <div class="font-display text-2xl font-semibold text-gray-900">{{ fmtCOP(monthChart.total) }}</div>
                  <div class="text-xs text-gray-400">Total del mes</div>
                </div>
              </div>

              <svg viewBox="0 0 720 180" class="w-full h-40 mt-5" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#9AE4D3" stop-opacity="0.45" />
                    <stop offset="100%" stop-color="#9AE4D3" stop-opacity="0" />
                  </linearGradient>
                </defs>
                <path :d="chartGeometry.areaPath" fill="url(#revenueGradient)" />
                <path :d="chartGeometry.linePath" fill="none" stroke="#5A7B74" stroke-width="2.5"
                      stroke-linecap="round" stroke-linejoin="round" />
              </svg>

              <div class="flex items-center justify-between text-xs text-gray-300 mt-1 px-0.5">
                <span>Día {{ monthChart.days[0]?.day }}</span>
                <span>Día {{ monthChart.days[monthChart.days.length - 1]?.day }}</span>
              </div>

              <div class="grid grid-cols-2 gap-3 mt-5">
                <div class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-100">
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" />
                  <div>
                    <div class="text-sm font-semibold text-amber-700">{{ fmtCOP(monthChart.totalWompi) }}</div>
                    <div class="text-[11px] text-amber-600/70">Wompi</div>
                  </div>
                </div>
                <div class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-100">
                  <span class="w-2.5 h-2.5 rounded-full bg-blue-400 flex-shrink-0" />
                  <div>
                    <div class="text-sm font-semibold text-blue-700">{{ fmtCOP(monthChart.totalPaypal) }}</div>
                    <div class="text-[11px] text-blue-600/70">PayPal</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Quick-action cards -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="card p-5 cursor-pointer hover:border-brand-mint/40 hover:shadow-sm transition-all group"
                   @click="switchSection('users')">
                <div class="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center mb-3
                            group-hover:bg-blue-100 transition-colors">
                  <IconUsers :size="17" class="text-indigo-500" />
                </div>
                <div class="text-sm font-semibold text-gray-900 mb-0.5">Usuarios</div>
                <p class="text-xs text-gray-400 leading-relaxed">Gestiona roles, edita y elimina cuentas.</p>
              </div>
              <div class="card p-5 cursor-pointer hover:border-brand-mint/40 hover:shadow-sm transition-all group"
                   @click="switchSection('sessions')">
                <div class="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center mb-3
                            group-hover:bg-amber-100 transition-colors">
                  <IconCalendarEvent :size="17" class="text-amber-500" />
                </div>
                <div class="text-sm font-semibold text-gray-900 mb-0.5">Clases programadas</div>
                <p class="text-xs text-gray-400 leading-relaxed">Crea clases en vivo con Google Meet.</p>
              </div>
              <div class="card p-5 cursor-pointer hover:border-brand-mint/40 hover:shadow-sm transition-all group"
                   @click="switchSection('groupclasses')">
                <div class="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center mb-3
                            group-hover:bg-emerald-100 transition-colors">
                  <IconDoor :size="17" class="text-brand-teal" />
                </div>
                <div class="text-sm font-semibold text-gray-900 mb-0.5">Clases grupales</div>
                <p class="text-xs text-gray-400 leading-relaxed">Salas en vivo con presencia en tiempo real.</p>
              </div>
            </div>
          </template>

          <!-- ── USUARIOS ──────────────────────────────────────────────── -->
          <template v-if="activeSection === 'users'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Usuarios</strong> registrados
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Gestiona roles, permisos y cuentas de estudiantes.</p>
            </div>
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconUsers :size="17" class="text-brand-mint" /> Usuarios ({{ users.length }})
                </div>
                <button @click="loadUsers" class="text-gray-400 hover:text-brand-teal transition-colors">
                  <IconRefresh :size="16" />
                </button>
              </div>

              <div v-if="usersLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>

              <div v-else class="divide-y divide-gray-50">
                <div v-for="u in users" :key="u.id" class="flex items-center gap-4 px-6 py-3.5">
                  <div class="w-9 h-9 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                              flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                    {{ (u.full_name?.[0] ?? u.email?.[0] ?? '?').toUpperCase() }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium text-gray-900 truncate">{{ u.full_name || '—' }}</div>
                    <div class="text-xs text-gray-400 truncate">{{ u.email }}</div>
                  </div>
                  <span :class="['text-xs font-semibold px-2.5 py-0.5 rounded-full border', ROLE_COLORS[u.role] ?? ROLE_COLORS.estudiante]">
                    {{ ROLE_LABELS[u.role] ?? u.role }}
                  </span>
                  <div class="text-xs text-gray-300 hidden lg:block flex-shrink-0">{{ fmtDate(u.created_at) }}</div>
                  <div class="flex items-center gap-1 flex-shrink-0">
                    <button @click="startEditUser(u)"
                            class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                      <IconEdit :size="15" />
                    </button>
                    <button @click="deleteUser(u.id)"
                            class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-400">
                      <IconTrash :size="15" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Edit role modal -->
            <div v-if="editingUser"
                 class="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center px-4"
                 @click.self="editingUser = null">
              <div class="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
                <h3 class="font-display text-lg font-light text-gray-900 mb-1">Editar usuario</h3>
                <p class="text-sm text-gray-400 mb-5">{{ editingUser.email }}</p>
                <label class="block text-xs font-medium text-gray-600 mb-2">Rol</label>
                <div class="mb-5">
                  <BaseSelect v-model="editRole" :options="roleOptions" />
                </div>
                <div class="flex gap-2">
                  <button @click="saveUser" class="btn-primary flex-1 justify-center text-sm">
                    <IconCheck :size="15" /> Guardar
                  </button>
                  <button @click="editingUser = null" class="btn-ghost text-sm px-4">
                    <IconX :size="15" />
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── SUSCRIPCIONES ─────────────────────────────────────────── -->
          <template v-if="activeSection === 'subscriptions'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Suscripciones</strong> activas
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Historial de pagos e inscripciones por curso.</p>
            </div>
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconCreditCard :size="17" class="text-brand-mint" /> Suscripciones
                </div>
                <div class="flex items-center gap-2">
                  <div class="w-32">
                    <BaseSelect v-model="subsFilter" :options="subsFilterOptions" size="sm" @update:model-value="loadSubs" />
                  </div>
                  <button @click="loadSubs" class="text-gray-400 hover:text-brand-teal transition-colors">
                    <IconRefresh :size="16" />
                  </button>
                </div>
              </div>

              <div v-if="subsLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="subs.length === 0" class="p-8 text-center text-sm text-gray-400">Sin resultados.</div>

              <div v-else class="divide-y divide-gray-50">
                <div v-for="s in subs" :key="s.id" class="flex items-center gap-4 px-6 py-3.5">
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium text-gray-900">
                      {{ s.profiles?.full_name || s.profiles?.email || '—' }}
                    </div>
                    <div class="text-xs text-gray-400 truncate">{{ s.courses?.title }}</div>
                  </div>
                  <div class="text-xs text-gray-400 hidden md:block">{{ fmtCOP(s.courses?.price ?? 0) }}</div>
                  <div class="text-xs text-gray-300 hidden lg:block">{{ fmtDate(s.starts_at) }}</div>
                  <button v-if="planProgress(s.payment_plans?.[0] ?? null)" @click="installmentsModalSub = s"
                          class="text-xs font-semibold px-2.5 py-0.5 rounded-full border transition-colors cursor-pointer
                                 bg-gray-50 text-gray-500 border-gray-200 hover:border-brand-mint/40 hover:text-brand-teal">
                    {{ planProgress(s.payment_plans?.[0] ?? null)!.paid }}/{{ planProgress(s.payment_plans?.[0] ?? null)!.total }} pagadas
                  </button>
                  <button @click="toggleSubStatus(s)"
                          :class="['text-xs font-semibold px-2.5 py-0.5 rounded-full border transition-colors cursor-pointer',
                            s.status === 'active' ? 'bg-emerald-50 text-brand-teal border-brand-mint/40 hover:bg-red-50 hover:text-red-500 hover:border-red-200'
                                                   : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-emerald-50 hover:text-brand-teal hover:border-brand-mint/40']">
                    {{ s.status === 'active' ? 'Activa' : 'Inactiva' }}
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── TRANSACCIONES ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'payments'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Transacciones</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">
                Todos los cobros — cursos y materiales, de contado o a cuotas.
              </p>
            </div>
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconCoins :size="17" class="text-brand-mint" /> Transacciones
                </div>
                <div class="flex items-center gap-2">
                  <div class="w-36">
                    <BaseSelect :model-value="transactionsFilter" :options="transactionsFilterOptions" size="sm"
                                @update:model-value="v => transactionsFilter = v as typeof transactionsFilter" />
                  </div>
                  <button @click="loadTransactions" class="text-gray-400 hover:text-brand-teal transition-colors">
                    <IconRefresh :size="16" />
                  </button>
                </div>
              </div>

              <div v-if="transactionsLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="filteredTransactions.length === 0" class="p-8 text-center text-sm text-gray-400">
                Sin resultados.
              </div>

              <div v-else class="divide-y divide-gray-50">
                <div v-for="t in filteredTransactions" :key="`${t.kind}-${t.id}`"
                     class="flex items-center gap-4 px-6 py-3.5">
                  <span class="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0"
                        :class="t.kind === 'course' ? 'bg-brand-mint/10 text-brand-teal' : 'bg-gray-100 text-gray-500'">
                    {{ t.kind === 'course' ? 'Curso' : 'Material' }}
                  </span>
                  <span :class="['text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border flex-shrink-0',
                                 PROVIDER_COLOR[t.provider] ?? 'bg-gray-50 text-gray-400 border-gray-200']">
                    {{ PROVIDER_LABEL[t.provider] ?? t.provider }}
                  </span>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium text-gray-900 truncate">{{ t.customer }}</div>
                    <div class="text-xs text-gray-400 truncate">{{ t.title }}</div>
                  </div>
                  <div class="text-xs text-gray-400 hidden md:block">{{ fmtCOP(t.amount) }}</div>
                  <div class="text-xs text-gray-300 hidden lg:block">{{ fmtDate(t.date) }}</div>
                  <div v-if="t.paymentPlan" class="text-xs text-gray-500 hidden sm:block">
                    {{ planProgress(t.paymentPlan)!.paid }}/{{ planProgress(t.paymentPlan)!.total }} cuotas
                    <template v-if="nextDueInstallment(t.paymentPlan)">
                      · próx. {{ fmtDueDate(nextDueInstallment(t.paymentPlan)!.due_date) }}
                    </template>
                  </div>
                  <span :class="['text-xs font-semibold px-2.5 py-0.5 rounded-full border flex-shrink-0',
                                 TX_STATUS_COLOR[t.status] ?? 'bg-gray-50 text-gray-400 border-gray-200']">
                    {{ TX_STATUS_LABEL[t.status] ?? t.status }}
                  </span>
                  <button v-if="t.paymentPlan && t.subRow" @click="installmentsModalSub = t.subRow"
                          class="text-xs font-medium text-brand-teal hover:underline flex-shrink-0">
                    Ver cuotas
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- Modal de detalle del plan de cuotas (compartido por Suscripciones y Transacciones) -->
          <div v-if="installmentsModalSub"
               class="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center px-4"
               @click.self="installmentsModalSub = null">
            <div class="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
              <h3 class="font-display text-lg font-light text-gray-900 mb-1">Plan de cuotas</h3>
              <p class="text-sm text-gray-400 mb-5">
                {{ installmentsModalSub.profiles?.full_name || installmentsModalSub.profiles?.email }} ·
                {{ installmentsModalSub.courses?.title }}
              </p>
              <div class="flex flex-col gap-2 max-h-96 overflow-y-auto">
                <div v-for="i in installmentsModalSub.payment_plans?.[0]?.installments ?? []" :key="i.id"
                     class="flex items-center justify-between gap-3 rounded-xl border border-gray-100 px-3.5 py-2.5">
                  <div>
                    <div class="text-sm font-medium text-gray-800">Cuota {{ i.installment_number }}</div>
                    <div class="text-xs text-gray-400">
                      {{ fmtDueDate(i.due_date) }} · {{ fmtCOP(i.amount_in_cents / 100) }}
                      <span v-if="i.attempt_count > 0"> · {{ i.attempt_count }} intento{{ i.attempt_count === 1 ? '' : 's' }}</span>
                    </div>
                  </div>
                  <span :class="['text-xs font-semibold px-2.5 py-0.5 rounded-full border flex-shrink-0', INSTALLMENT_STATUS_COLOR[i.status]]">
                    {{ INSTALLMENT_STATUS_LABEL[i.status] ?? i.status }}
                  </span>
                </div>
              </div>
              <button @click="installmentsModalSub = null" class="btn-ghost text-sm px-4 mt-5 w-full justify-center">
                Cerrar
              </button>
            </div>
          </div>

          <!-- ── CLASES ─────────────────────────────────────────────────── -->
          <template v-if="activeSection === 'sessions'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Clases</strong> programadas
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Crea y gestiona clases en vivo con Google Meet.</p>
            </div>
            <div class="flex items-center justify-between">
              <div class="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <IconCalendarEvent :size="17" class="text-brand-mint" /> Clases programadas
              </div>
              <button @click="showNewSession ? closeSessionForm() : openNewSessionForm()" class="btn-primary text-sm">
                <IconPlus :size="15" /> Nueva clase
              </button>
            </div>

            <!-- Link de pago recién generado (clase personalizada) -->
            <div v-if="createdCheckoutUrl" class="card p-4 bg-emerald-50/50 border border-brand-mint/30 flex items-center gap-3">
              <IconCheck :size="16" class="text-brand-teal flex-shrink-0" />
              <div class="flex-1 min-w-0 text-xs">
                <div class="font-medium text-gray-700">Clase creada — correo con el link enviado al estudiante.</div>
                <div class="text-brand-teal truncate">{{ createdCheckoutUrl }}</div>
              </div>
              <button @click="copyCheckoutUrl"
                      class="p-1.5 rounded-lg hover:bg-white transition-colors text-gray-400 flex-shrink-0" title="Copiar link">
                <IconCopy :size="14" />
              </button>
              <button @click="createdCheckoutUrl = null"
                      class="p-1.5 rounded-lg hover:bg-white transition-colors text-gray-400 flex-shrink-0">
                <IconX :size="14" />
              </button>
            </div>

            <!-- Form nueva clase -->
            <div v-if="showNewSession" class="card p-6">
              <h3 class="font-display text-base font-medium text-gray-900 mb-4">
                {{ editingCustomClassId ? 'Editar clase personalizada' : 'Programar clase' }}
              </h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div v-if="!editingCustomClassId" class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Curso</span>
                  <BaseSelect v-model="newSession.course_id" :options="newSessionCourseOptions" />
                </div>

                <div class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Plataforma</span>
                  <BaseSelect v-model="newSession.platform" :options="platformOptions" />
                </div>

                <div class="flex flex-col gap-1.5 md:col-span-2">
                  <span class="text-xs font-medium text-gray-600">
                    Fecha{{ classSlots.length > 1 ? 's' : '' }} de la clase
                  </span>
                  <AdminScheduleEditor v-model="classSlots" />
                </div>

                <template v-if="isCustomClass">
                  <div class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Estudiante</span>
                    <BaseSelect v-model="newSession.student_id" :options="studentOptions" />
                  </div>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Título de la clase</span>
                    <input v-model="newSession.title" type="text" placeholder="Ej. Clase de refuerzo vocal"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Descripción (opcional)</span>
                    <textarea v-model="newSession.description" rows="2"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none
                                     focus:border-brand-mint resize-none"></textarea>
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Precio (COP)</span>
                    <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                      <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                      <input v-model.number="newSession.price" type="number" min="0"
                             class="flex-1 text-sm outline-none w-0" />
                    </div>
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Precio USD (opcional, para PayPal)</span>
                    <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                      <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                      <input v-model.number="newSession.price_usd" type="number" min="0" step="0.01"
                             placeholder="Déjalo vacío para no ofrecer PayPal"
                             class="flex-1 text-sm outline-none w-0" />
                    </div>
                  </label>
                </template>

                <label class="flex flex-col gap-1.5 md:col-span-2">
                  <span class="text-xs font-medium text-gray-600">Link del Meet</span>
                  <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                              focus-within:border-brand-mint transition-colors">
                    <IconLink :size="15" class="text-gray-300 flex-shrink-0" />
                    <input v-model="newSession.meet_link" type="url"
                           placeholder="https://meet.google.com/..."
                           class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300" />
                  </div>
                </label>
              </div>

              <div class="flex gap-2 mt-5">
                <button @click="saveSession" :disabled="savingCustomClass" class="btn-primary text-sm disabled:opacity-50">
                  <IconCheck :size="15" /> Guardar clase
                </button>
                <button @click="closeSessionForm" class="btn-ghost text-sm">
                  Cancelar
                </button>
              </div>
            </div>

            <!-- Lista de clases personalizadas -->
            <div v-if="customClasses.length > 0" class="card overflow-hidden">
              <div class="px-6 py-3 border-b border-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Clases personalizadas
              </div>
              <div class="divide-y divide-gray-50">
                <div v-for="c in customClasses" :key="c.id" class="flex items-center gap-4 px-6 py-4">
                  <div class="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center flex-shrink-0">
                    <IconUser :size="18" class="text-gray-400" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold text-gray-900 flex items-center gap-2">
                      {{ c.title }}
                      <span class="text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded-full"
                            :class="c.status === 'paid' ? 'bg-emerald-50 text-brand-teal' : 'bg-amber-50 text-amber-600'">
                        {{ c.status === 'paid' ? 'Pagada' : c.status === 'cancelled' ? 'Cancelada' : 'Pendiente' }}
                      </span>
                    </div>
                    <div class="flex flex-wrap gap-3 text-xs text-gray-400 mt-0.5">
                      <span class="flex items-center gap-1">
                        <IconClock :size="12" /> {{ scheduleSummary(c.custom_class_schedules) }}
                      </span>
                      <span>{{ c.student?.full_name ?? c.student?.email }}</span>
                      <span>${{ c.price.toLocaleString('es-CO') }} {{ c.currency }}</span>
                    </div>
                  </div>
                  <button v-if="c.status === 'pending'" @click="resendCustomClassInvite(c.id)"
                          class="text-xs font-medium text-brand-teal hover:underline flex items-center gap-1 flex-shrink-0">
                    <IconRefresh :size="12" /> Reenviar correo
                  </button>
                  <a v-if="c.meet_link" :href="c.meet_link" target="_blank"
                     class="text-xs text-brand-teal hover:underline flex items-center gap-1 flex-shrink-0">
                    <IconExternalLink :size="12" /> Meet
                  </a>
                  <button @click="startEditCustomClass(c)"
                          class="p-1.5 rounded-lg hover:bg-gray-50 hover:text-brand-teal transition-colors text-gray-300 flex-shrink-0" title="Editar">
                    <IconEdit :size="15" />
                  </button>
                  <button @click="deleteCustomClass(c.id)"
                          class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300 flex-shrink-0">
                    <IconTrash :size="15" />
                  </button>
                </div>
              </div>
            </div>

            <!-- Lista de clases -->
            <div v-if="sessionsLoading" class="card p-8 text-center text-sm text-gray-400">Cargando...</div>
            <div v-else-if="sessions.length === 0" class="card p-8 text-center text-sm text-gray-400">
              Sin clases programadas.
            </div>
            <div v-else class="card overflow-hidden">
              <div class="divide-y divide-gray-50">
                <div v-for="s in sessions" :key="s.id" class="flex items-center gap-4 px-6 py-4">
                  <div class="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                    <IconBrandGoogle :size="18" class="text-brand-teal" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold text-gray-900">{{ s.courses?.title }}</div>
                    <div class="flex flex-wrap gap-3 text-xs text-gray-400 mt-0.5">
                      <span class="flex items-center gap-1">
                        <IconClock :size="12" /> {{ fmtDate(s.starts_at) }}
                      </span>
                      <span class="text-gray-300">{{ s.platform }}</span>
                    </div>
                  </div>
                  <button @click="router.push(`/aula/sesion/${s.id}`)"
                          class="text-xs font-medium text-white bg-gradient-to-r from-brand-mint to-brand-teal
                                 px-3 py-1.5 rounded-xl hover:opacity-90 transition-opacity flex items-center gap-1 flex-shrink-0">
                    <IconUsers :size="13" /> Sala
                  </button>
                  <a v-if="s.meet_link" :href="s.meet_link" target="_blank"
                     class="text-xs text-brand-teal hover:underline flex items-center gap-1 flex-shrink-0">
                    <IconLink :size="12" /> Abrir link
                  </a>
                  <button @click="deleteSession(s.id)"
                          class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300 flex-shrink-0">
                    <IconTrash :size="15" />
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── CURSOS ─────────────────────────────────────────────────── -->
          <template v-if="activeSection === 'courses'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Cursos</strong> disponibles
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Activa, edita y gestiona el catálogo de cursos.</p>
            </div>
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconBooks :size="17" class="text-brand-mint" /> Cursos ({{ courses.length }})
                </div>
                <div class="flex items-center gap-2">
                  <button @click="startNewCourse" class="btn-primary text-xs py-1.5 px-3">
                    <IconPlus :size="14" /> Nuevo curso
                  </button>
                  <button @click="loadCoursesAdmin" class="text-gray-400 hover:text-brand-teal transition-colors">
                    <IconRefresh :size="16" />
                  </button>
                </div>
              </div>

              <div v-if="coursesLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="courses.length === 0" class="p-12 text-center text-sm text-gray-400">
                <IconBooks :size="32" class="mx-auto mb-3 opacity-20" />
                Sin cursos todavía. Crea el primero.
              </div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="c in courses" :key="c.id" class="flex items-center gap-4 px-6 py-4">
                  <!-- Cover thumbnail -->
                  <div class="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100 border border-gray-100">
                    <img v-if="c.cover_url" :src="c.cover_url" class="w-full h-full object-cover" />
                    <div v-else class="w-full h-full flex items-center justify-center">
                      <IconPhoto :size="20" class="text-gray-300" />
                    </div>
                  </div>

                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold text-gray-900 truncate">{{ c.title }}</div>
                    <div class="text-xs text-gray-400 mt-0.5">
                      {{ c.level === 'beginner' ? 'Básico' : c.level === 'intermediate' ? 'Intermedio' : 'Avanzado' }}
                      · {{ fmtCOP(c.price) }}
                    </div>
                    <div v-if="c.description" class="text-xs text-gray-300 truncate mt-0.5">{{ c.description }}</div>
                  </div>

                  <div class="flex items-center gap-2 flex-shrink-0">
                    <!-- Toggle activo -->
                    <button @click="toggleCourse(c)" :title="c.is_active ? 'Desactivar' : 'Activar'"
                            :class="['transition-colors', c.is_active ? 'text-brand-teal hover:text-red-400' : 'text-gray-300 hover:text-brand-teal']">
                      <component :is="c.is_active ? IconToggleRight : IconToggleLeft" :size="26" />
                    </button>
                    <!-- Editar -->
                    <button @click="startEditCourse(c)"
                            class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                      <IconEdit :size="16" />
                    </button>
                    <!-- Eliminar -->
                    <button @click="deleteCourse(c.id)"
                            class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-400">
                      <IconTrash :size="16" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- ── Modal crear / editar curso ──────────────────────────── -->
            <div v-if="showCourseModal"
                 class="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center
                        overflow-y-auto px-4 py-10"
                 @click.self="closeCourseModal">
              <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg">

                <!-- Header -->
                <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                  <h3 class="font-display text-lg font-light text-gray-900">
                    {{ isCreatingCourse ? 'Nuevo curso' : 'Editar curso' }}
                  </h3>
                  <button @click="closeCourseModal" class="text-gray-400 hover:text-gray-600 transition-colors">
                    <IconX :size="18" />
                  </button>
                </div>

                <div class="px-6 py-5 flex flex-col gap-5">

                  <!-- Imagen de portada -->
                  <div>
                    <div class="text-xs font-medium text-gray-600 mb-2">Imagen de portada</div>
                    <label class="block cursor-pointer">
                      <div :class="['relative rounded-xl overflow-hidden border-2 border-dashed transition-colors',
                                    coverPreview ? 'border-brand-mint/40' : 'border-gray-200 hover:border-brand-mint/40']">
                        <img v-if="coverPreview" :src="coverPreview"
                             class="w-full h-44 object-cover" />
                        <div v-else class="w-full h-44 flex flex-col items-center justify-center gap-2">
                          <IconPhoto :size="32" class="text-gray-300" />
                          <span class="text-xs text-gray-400">Haz clic para subir imagen</span>
                          <span class="text-xs text-gray-300">JPG, PNG, WebP · máx. 5 MB</span>
                        </div>
                        <div v-if="coverPreview"
                             class="absolute inset-0 bg-black/0 hover:bg-black/20 transition-colors
                                    flex items-center justify-center opacity-0 hover:opacity-100">
                          <span class="text-white text-xs font-medium bg-black/50 px-3 py-1.5 rounded-full">
                            Cambiar imagen
                          </span>
                        </div>
                      </div>
                      <input type="file" accept="image/jpeg,image/png,image/webp"
                             class="hidden" @change="onCoverChange" />
                    </label>
                  </div>

                  <!-- Título -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Título</span>
                    <input v-model="courseForm.title" type="text"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <!-- Descripción -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Descripción</span>
                    <textarea v-model="courseForm.description" rows="3"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none
                                     focus:border-brand-mint resize-none"></textarea>
                  </label>

                  <!-- Nivel + Precio -->
                  <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Nivel</span>
                      <BaseSelect v-model="courseForm.level" :options="levelOptions" />
                    </div>

                    <label class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Precio</span>
                      <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                        <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                        <input v-model.number="courseForm.price" type="number" min="0"
                               class="flex-1 text-sm outline-none w-0" />
                      </div>
                    </label>
                  </div>

                  <!-- Precio USD (PayPal) -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Precio USD (PayPal)</span>
                    <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                      <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                      <input v-model.number="courseForm.price_usd" type="number" min="0" step="0.01"
                             placeholder="Déjalo vacío para no ofrecer PayPal en este curso"
                             class="flex-1 text-sm outline-none w-0" />
                    </div>
                  </label>

                  <!-- Moneda + Estado -->
                  <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Moneda</span>
                      <BaseSelect v-model="courseForm.currency" :options="currencyOptions" />
                    </div>

                    <div class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Estado</span>
                      <button @click="courseForm.is_active = !courseForm.is_active"
                              :class="['flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors',
                                       courseForm.is_active
                                         ? 'border-brand-mint/40 bg-emerald-50 text-brand-teal'
                                         : 'border-gray-200 bg-gray-50 text-gray-400']">
                        <component :is="courseForm.is_active ? IconToggleRight : IconToggleLeft" :size="18" />
                        {{ courseForm.is_active ? 'Activo' : 'Inactivo' }}
                      </button>
                    </div>
                  </div>

                  <!-- Fecha de finalización -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Fecha de finalización del curso</span>
                    <input v-model="courseForm.end_date" type="date"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                    <span class="text-[11px] text-gray-400">Se usa como límite al generar el horario por días fijos de cada mes.</span>
                  </label>

                  <!-- Horario de clases -->
                  <div>
                    <div class="flex items-center justify-between mb-2">
                      <span class="text-xs font-medium text-gray-600">Horario de clases</span>
                    </div>
                    <AdminScheduleEditor v-model="courseScheduleSlots" :course-end-date="courseForm.end_date" />
                    <p v-if="courseScheduleSlots.length === 0" class="text-[11px] text-amber-600 mt-2">
                      Sin fechas asignadas, los estudiantes no podrán comprar este curso.
                    </p>
                  </div>
                </div>

                <!-- Footer -->
                <div class="px-6 py-4 border-t border-gray-50 flex gap-2">
                  <button @click="saveCourse" :disabled="savingCourse || !courseForm.title"
                          class="btn-primary flex-1 justify-center text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingCourse" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingCourse ? 'Guardando...' : (isCreatingCourse ? 'Crear curso' : 'Guardar cambios') }}
                  </button>
                  <button @click="closeCourseModal" class="btn-ghost text-sm px-4">
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── CLASES GRUPALES ───────────────────────────────────────── -->
          <template v-if="activeSection === 'groupclasses'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Clases grupales</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Salas en vivo con presencia en tiempo real para estudiantes.</p>
            </div>
            <div class="flex items-center justify-between">
              <div class="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <IconDoor :size="17" class="text-brand-mint" /> Clases grupales
              </div>
              <button @click="showNewClass = !showNewClass" class="btn-primary text-sm">
                <IconPlus :size="15" /> Nueva clase
              </button>
            </div>

            <!-- Form nueva clase grupal -->
            <div v-if="showNewClass" class="card p-6">
              <h3 class="font-display text-base font-medium text-gray-900 mb-4">
                Crear clase grupal
              </h3>
              <div class="flex flex-col gap-3">
                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Nombre de la clase</span>
                  <input v-model="newClass.title" type="text" placeholder="Ej: Técnica Vocal Avanzada"
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none
                                focus:border-brand-mint"
                         @input="!newClass.slug && (newClass.slug = toSlug(newClass.title))" />
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Descripción (opcional)</span>
                  <textarea v-model="newClass.description" rows="2" placeholder="Descripción breve..."
                            class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none
                                   focus:border-brand-mint resize-none"></textarea>
                </label>

                <div class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Curso asociado</span>
                  <BaseSelect v-model="newClass.course_id" :options="newClassCourseOptions" />
                </div>

                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Slug del enlace</span>
                  <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2.5
                              focus-within:border-brand-mint transition-colors text-sm">
                    <span class="text-gray-300 flex-shrink-0">/clase/</span>
                    <input v-model="newClass.slug" type="text" placeholder="mi-clase"
                           class="flex-1 outline-none bg-transparent" />
                  </div>
                </label>
              </div>

              <div class="flex gap-2 mt-5">
                <button @click="createGroupClass" :disabled="savingClass || !newClass.title"
                        class="btn-primary text-sm disabled:opacity-60">
                  <IconLoader2 v-if="savingClass" :size="15" class="animate-spin" />
                  <IconCheck v-else :size="15" />
                  {{ savingClass ? 'Guardando...' : 'Crear clase' }}
                </button>
                <button @click="showNewClass = false" class="btn-ghost text-sm">Cancelar</button>
              </div>
            </div>

            <!-- Lista de clases grupales -->
            <div v-if="groupClassesLoading" class="card p-8 text-center text-sm text-gray-400">
              Cargando...
            </div>
            <div v-else-if="groupClasses.length === 0 && !showNewClass"
                 class="card p-10 text-center text-gray-400">
              <IconDoor :size="32" class="mx-auto mb-3 opacity-30" />
              <p class="text-sm">Sin clases grupales. Crea una para empezar.</p>
            </div>

            <div v-else class="flex flex-col gap-3">
              <div v-for="gc in groupClasses" :key="gc.id"
                   class="card p-5 flex items-center gap-4">
                <!-- Status indicator -->
                <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                     :class="gc.is_active ? 'bg-emerald-50' : 'bg-gray-50'">
                  <IconDoor :size="18" :class="gc.is_active ? 'text-brand-teal' : 'text-gray-300'" />
                </div>

                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="text-sm font-semibold text-gray-900 truncate">{{ gc.title }}</span>
                    <span :class="gc.is_active
                        ? 'bg-emerald-50 text-brand-teal border-brand-mint/30'
                        : 'bg-gray-50 text-gray-400 border-gray-200'"
                          class="text-[10px] font-semibold px-2 py-0.5 rounded-full border flex-shrink-0">
                      {{ gc.is_active ? 'Activa' : 'Inactiva' }}
                    </span>
                  </div>
                  <div v-if="gc.description" class="text-xs text-gray-400 mt-0.5 truncate">
                    {{ gc.description }}
                  </div>
                  <div class="flex items-center gap-2 mt-0.5">
                    <span class="text-xs text-gray-300 font-mono">/clase/{{ gc.slug }}</span>
                    <span v-if="gc.course_id"
                          class="text-[10px] bg-teal-50 text-brand-teal border border-brand-mint/20
                                 px-1.5 py-0.5 rounded font-medium">
                      {{ courses.find(c => c.id === gc.course_id)?.title ?? 'Curso' }}
                    </span>
                    <span v-else class="text-[10px] text-gray-300">Sin curso</span>
                  </div>
                </div>

                <div class="flex items-center gap-1 flex-shrink-0">
                  <!-- Copiar link -->
                  <button @click="copyLink(gc.slug)"
                          :title="copiedSlug === gc.slug ? '¡Copiado!' : 'Copiar enlace'"
                          :class="copiedSlug === gc.slug
                            ? 'text-brand-teal bg-emerald-50 border-brand-mint/30'
                            : 'text-gray-400 hover:text-brand-teal hover:bg-emerald-50'"
                          class="p-2 rounded-xl border border-transparent transition-colors">
                    <IconCheck v-if="copiedSlug === gc.slug" :size="15" />
                    <IconCopy v-else :size="15" />
                  </button>

                  <!-- Ver sala en vivo -->
                  <button @click="router.push(`/aula/clase/${gc.id}`)"
                          title="Ver sala en vivo"
                          class="p-2 rounded-xl border border-transparent text-gray-400
                                 hover:text-brand-teal hover:bg-emerald-50 transition-colors">
                    <IconExternalLink :size="15" />
                  </button>

                  <!-- Toggle activo/inactivo -->
                  <button @click="toggleGroupClass(gc)"
                          :title="gc.is_active ? 'Desactivar' : 'Activar'"
                          :class="gc.is_active
                            ? 'text-brand-teal hover:text-red-400'
                            : 'text-gray-300 hover:text-brand-teal'"
                          class="transition-colors px-1">
                    <component :is="gc.is_active ? IconToggleRight : IconToggleLeft" :size="24" />
                  </button>

                  <!-- Eliminar -->
                  <button @click="deleteGroupClass(gc.id)"
                          class="p-2 rounded-xl border border-transparent text-gray-300
                                 hover:text-red-500 hover:bg-red-50 transition-colors">
                    <IconTrash :size="15" />
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── INSTRUCTORAS ──────────────────────────────────────────── -->
          <template v-if="activeSection === 'instructors'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Instructoras</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Perfiles visibles en la página principal.</p>
            </div>

            <!-- Crear / editar -->
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconStar :size="16" class="text-brand-mint" />
                  Instructoras ({{ instructors.length }})
                </div>
                <button @click="toggleNewInstructorForm"
                        class="btn-primary text-xs py-1.5 px-3">
                  <IconPlus :size="14" /> Nueva
                </button>
              </div>

              <!-- Formulario crear/editar -->
              <div v-if="showInstructorForm" class="px-6 py-5 border-b border-gray-50 bg-gray-50/40">
                <h3 class="text-sm font-semibold text-gray-900 mb-4">
                  {{ isCreatingInstructor ? 'Nueva instructora' : 'Editar instructora' }}
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">

                  <!-- Foto -->
                  <div class="md:col-span-2">
                    <label class="block text-xs font-medium text-gray-600 mb-2">Foto</label>
                    <label class="cursor-pointer">
                      <div class="flex items-center gap-4">
                        <div class="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br
                                    from-emerald-50 to-teal-100 flex items-center justify-center
                                    border-2 border-dashed border-gray-200 hover:border-brand-mint/50 transition-colors flex-shrink-0">
                          <img v-if="instrPhotoPreview" :src="instrPhotoPreview"
                               class="w-full h-full object-cover" />
                          <IconPhoto v-else :size="22" class="text-gray-300" />
                        </div>
                        <div class="text-xs text-gray-400">
                          <span class="text-brand-teal font-medium">Haz clic para subir foto</span><br>
                          JPG, PNG, WebP · circular · máx. 5 MB
                        </div>
                      </div>
                      <input type="file" accept="image/jpeg,image/png,image/webp"
                             class="hidden" @change="onInstrPhotoChange" />
                    </label>
                  </div>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Nombre completo *</span>
                    <input v-model="instructorForm.full_name" type="text" placeholder="Ej: Ana García"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Especialidad</span>
                    <input v-model="instructorForm.specialty" type="text" placeholder="Ej: Técnica vocal, Jazz"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Biografía</span>
                    <textarea v-model="instructorForm.bio" rows="3" maxlength="300"
                              placeholder="Descripción breve de la instructora..."
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint resize-none"></textarea>
                    <span class="text-xs text-gray-400 self-end">
                      {{ 300 - (instructorForm.bio?.length ?? 0) }} caracteres restantes
                    </span>
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                      <IconBrandInstagram :size="13" class="text-pink-500" /> Instagram
                    </span>
                    <input v-model="instructorForm.instagram_url" type="url"
                           placeholder="https://instagram.com/..."
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                      <IconBrandYoutube :size="13" class="text-red-500" /> YouTube
                    </span>
                    <input v-model="instructorForm.youtube_url" type="url"
                           placeholder="https://youtube.com/@..."
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Orden de aparición</span>
                    <input v-model.number="instructorForm.display_order" type="number" min="0"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>
                </div>

                <div class="flex gap-2 mt-5">
                  <button @click="saveInstructor" :disabled="savingInstructor || !instructorForm.full_name" class="btn-primary text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingInstructor" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingInstructor ? 'Guardando...' : (isCreatingInstructor ? 'Guardar instructora' : 'Guardar cambios') }}
                  </button>
                  <button @click="closeInstructorForm" class="btn-ghost text-sm">Cancelar</button>
                </div>
              </div>

              <!-- Lista -->
              <div v-if="instructorsLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="instructors.length === 0 && !showInstructorForm"
                   class="p-12 text-center text-sm text-gray-400">
                <IconStar :size="32" class="mx-auto mb-3 opacity-20" />
                Sin instructoras todavía. Crea la primera.
              </div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="inst in instructors" :key="inst.id"
                     class="flex items-center gap-4 px-6 py-4">
                  <!-- Photo -->
                  <div class="w-12 h-12 rounded-full overflow-hidden bg-gradient-to-br
                              from-emerald-50 to-teal-100 flex items-center justify-center
                              flex-shrink-0 border border-gray-100">
                    <img v-if="inst.photo_url" :src="inst.photo_url" class="w-full h-full object-cover" />
                    <IconUser v-else :size="20" class="text-gray-300" />
                  </div>

                  <!-- Info -->
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm font-semibold text-gray-900 truncate">{{ inst.full_name }}</span>
                      <span v-if="inst.specialty"
                            class="text-[10px] bg-emerald-50 text-brand-teal border border-brand-mint/30
                                   rounded-full px-2 py-0.5 font-medium flex-shrink-0">
                        {{ inst.specialty }}
                      </span>
                    </div>
                    <p v-if="inst.bio" class="text-xs text-gray-400 mt-0.5 line-clamp-1">{{ inst.bio }}</p>
                    <div class="flex items-center gap-3 mt-1">
                      <a v-if="inst.instagram_url" :href="inst.instagram_url" target="_blank"
                         class="flex items-center gap-1 text-[10px] text-pink-400 hover:text-pink-600 transition-colors">
                        <IconBrandInstagram :size="12" /> Instagram
                      </a>
                      <a v-if="inst.youtube_url" :href="inst.youtube_url" target="_blank"
                         class="flex items-center gap-1 text-[10px] text-red-400 hover:text-red-600 transition-colors">
                        <IconBrandYoutube :size="12" /> YouTube
                      </a>
                    </div>
                  </div>

                  <!-- Order badge -->
                  <div class="flex items-center gap-1 text-xs text-gray-300 flex-shrink-0">
                    <IconGripVertical :size="14" />
                    {{ inst.display_order }}
                  </div>

                  <!-- Actions -->
                  <div class="flex items-center gap-1 flex-shrink-0">
                    <button @click="toggleInstructor(inst)"
                            :title="inst.is_active ? 'Desactivar' : 'Activar'"
                            :class="inst.is_active
                              ? 'text-brand-teal hover:text-red-400'
                              : 'text-gray-300 hover:text-brand-teal'"
                            class="transition-colors">
                      <component :is="inst.is_active ? IconToggleRight : IconToggleLeft" :size="26" />
                    </button>
                    <button @click="startEditInstructor(inst)"
                            class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                      <IconEdit :size="15" />
                    </button>
                    <button @click="deleteInstructor(inst.id)"
                            class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300">
                      <IconTrash :size="15" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ── TÉCNICAS Y ENFOQUES ─────────────────────────────────── -->
          <template v-if="activeSection === 'techniques'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Técnicas y enfoques</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Grupos y técnicas mostrados en la sección "Técnicas y enfoques" del home.</p>
            </div>

            <!-- Crear / editar -->
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconWaveSine :size="16" class="text-brand-mint" />
                  Grupos ({{ techniqueGroups.length }})
                </div>
                <button @click="toggleNewGroupForm" class="btn-primary text-xs py-1.5 px-3">
                  <IconPlus :size="14" /> Nuevo grupo
                </button>
              </div>

              <!-- Formulario crear/editar -->
              <div v-if="showGroupForm" class="px-6 py-5 border-b border-gray-50 bg-gray-50/40">
                <h3 class="text-sm font-semibold text-gray-900 mb-4">
                  {{ isCreatingGroup ? 'Nuevo grupo' : 'Editar grupo' }}
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Nombre *</span>
                    <input v-model="groupForm.name" type="text" placeholder="Ej: Base y respiración"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Orden de aparición</span>
                    <input v-model.number="groupForm.display_order" type="number" min="0"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Descripción</span>
                    <textarea v-model="groupForm.description" rows="2" maxlength="200"
                              placeholder="Ej: El punto de partida: controlar el aire y relajar el cuerpo..."
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint resize-none"></textarea>
                  </label>
                </div>

                <!-- Técnicas del grupo -->
                <div class="mt-5">
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-xs font-medium text-gray-600">Técnicas de este grupo</span>
                    <button @click="addGroupItemSlot" class="btn-ghost text-xs py-1 px-2">
                      <IconPlus :size="13" /> Agregar técnica
                    </button>
                  </div>
                  <div class="flex flex-col gap-2">
                    <div v-for="(item, idx) in groupItemSlots" :key="idx"
                         class="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-2">
                      <BaseSelect v-model="item.icon_name" :options="TECHNIQUE_ICON_OPTIONS" class="w-40 flex-shrink-0" />
                      <component :is="techniqueIcon(item.icon_name)" :size="16" class="text-brand-teal flex-shrink-0" />
                      <input v-model="item.title" type="text" placeholder="Ej: Respiración diafragmática"
                             class="flex-1 min-w-0 border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-mint" />
                      <button @click="removeGroupItemSlot(idx)"
                              class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300 flex-shrink-0">
                        <IconTrash :size="15" />
                      </button>
                    </div>
                    <p v-if="groupItemSlots.length === 0" class="text-xs text-gray-400 py-2">
                      Sin técnicas todavía. Agrega al menos una.
                    </p>
                  </div>
                </div>

                <div class="flex gap-2 mt-5">
                  <button @click="saveGroup" :disabled="savingGroup || !groupForm.name" class="btn-primary text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingGroup" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingGroup ? 'Guardando...' : (isCreatingGroup ? 'Guardar grupo' : 'Guardar cambios') }}
                  </button>
                  <button @click="closeGroupForm" class="btn-ghost text-sm">Cancelar</button>
                </div>
              </div>

              <!-- Lista -->
              <div v-if="techniqueGroupsLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="techniqueGroups.length === 0 && !showGroupForm"
                   class="p-12 text-center text-sm text-gray-400">
                <IconWaveSine :size="32" class="mx-auto mb-3 opacity-20" />
                Sin grupos todavía. Crea el primero.
              </div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="group in techniqueGroups" :key="group.id" class="px-6 py-4">
                  <div class="flex items-center gap-4">
                    <!-- Info -->
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-sm font-semibold text-gray-900 truncate">{{ group.name }}</span>
                        <span class="text-[10px] bg-emerald-50 text-brand-teal border border-brand-mint/30
                                     rounded-full px-2 py-0.5 font-medium flex-shrink-0">
                          {{ group.items.length }} técnica{{ group.items.length === 1 ? '' : 's' }}
                        </span>
                      </div>
                      <p v-if="group.description" class="text-xs text-gray-400 mt-0.5 line-clamp-1">{{ group.description }}</p>
                    </div>

                    <!-- Order badge -->
                    <div class="flex items-center gap-1 text-xs text-gray-300 flex-shrink-0">
                      <IconGripVertical :size="14" />
                      {{ group.display_order }}
                    </div>

                    <!-- Actions -->
                    <div class="flex items-center gap-1 flex-shrink-0">
                      <button @click="toggleGroup(group)"
                              :title="group.is_active ? 'Desactivar' : 'Activar'"
                              :class="group.is_active
                                ? 'text-brand-teal hover:text-red-400'
                                : 'text-gray-300 hover:text-brand-teal'"
                              class="transition-colors">
                        <component :is="group.is_active ? IconToggleRight : IconToggleLeft" :size="26" />
                      </button>
                      <button @click="startEditGroup(group)"
                              class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                        <IconEdit :size="15" />
                      </button>
                      <button @click="deleteGroup(group.id)"
                              class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300">
                        <IconTrash :size="15" />
                      </button>
                    </div>
                  </div>

                  <!-- Chips de técnicas -->
                  <div v-if="group.items.length > 0" class="flex flex-wrap gap-1.5 mt-3">
                    <span v-for="item in group.items" :key="item.id"
                          class="flex items-center gap-1 text-[11px] bg-gray-50 border border-gray-100
                                 rounded-full px-2.5 py-1 text-gray-500">
                      <component :is="techniqueIcon(item.icon_name)" :size="12" class="text-brand-teal" />
                      {{ item.title }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ── CLASE PERSONALIZADA (TIERS) ──────────────────────────── -->
          <template v-if="activeSection === 'clasetiers'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Clase Personalizada</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Contenido de la sección "Clase personalizada" en /cursos: encabezado, pasos y planes.</p>
            </div>

            <!-- Encabezado de la sección -->
            <div class="card overflow-hidden">
              <div class="flex items-center gap-2 px-6 py-4 border-b border-gray-50 text-sm font-semibold text-gray-900">
                <IconMessageCircle :size="16" class="text-brand-mint" />
                Encabezado
              </div>
              <div v-if="customClassContentLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else class="px-6 py-5">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Texto pequeño (eyebrow)</span>
                    <input v-model="classPageForm.eyebrow" type="text"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Palabra destacada</span>
                    <input v-model="classPageForm.title_highlight" type="text" placeholder="Ej: Hablemos"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Título</span>
                    <input v-model="classPageForm.title" type="text"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Subtítulo</span>
                    <textarea v-model="classPageForm.subtitle" rows="2"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint resize-none"></textarea>
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Texto del sello ("Aquí no hay clases sueltas")</span>
                    <input v-model="classPageForm.badge_text" type="text"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>
                </div>

                <div class="flex gap-2 mt-5">
                  <button @click="saveClassPageForm" :disabled="savingClassPageForm" class="btn-primary text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingClassPageForm" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingClassPageForm ? 'Guardando...' : 'Guardar cambios' }}
                  </button>
                </div>

                <p class="text-xs text-gray-400 mt-4">
                  La instructora y su biografía se editan desde <button @click="switchSection('instructors')" class="text-brand-teal hover:underline">Instructoras</button>
                  — la sección muestra a la primera instructora activa.
                </p>
              </div>
            </div>

            <!-- Pasos -->
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconClipboard :size="16" class="text-brand-mint" />
                  Pasos ({{ classSteps.length }})
                </div>
                <button @click="toggleNewStepForm" class="btn-primary text-xs py-1.5 px-3">
                  <IconPlus :size="14" /> Nuevo paso
                </button>
              </div>

              <!-- Formulario crear/editar -->
              <div v-if="showStepForm" class="px-6 py-5 border-b border-gray-50 bg-gray-50/40">
                <h3 class="text-sm font-semibold text-gray-900 mb-4">
                  {{ isCreatingStep ? 'Nuevo paso' : 'Editar paso' }}
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Título *</span>
                    <input v-model="stepForm.title" type="text" placeholder="Ej: Cuéntame tu caso"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Orden de aparición</span>
                    <input v-model.number="stepForm.display_order" type="number" min="0"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Descripción *</span>
                    <textarea v-model="stepForm.body" rows="2"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint resize-none"></textarea>
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Chips (separados por coma, opcional)</span>
                    <input v-model="stepForm.topics_text" type="text"
                           placeholder="Ej: Valoración inicial, Construcción vocal, Ajuste de rango"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex items-center gap-2 md:col-span-2">
                    <input v-model="stepForm.show_whatsapp" type="checkbox" class="rounded border-gray-300" />
                    <span class="text-xs font-medium text-gray-600">Mostrar botón de WhatsApp en este paso</span>
                  </label>
                </div>

                <div class="flex gap-2 mt-5">
                  <button @click="saveStep" :disabled="savingStep || !stepForm.title || !stepForm.body" class="btn-primary text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingStep" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingStep ? 'Guardando...' : (isCreatingStep ? 'Guardar paso' : 'Guardar cambios') }}
                  </button>
                  <button @click="closeStepForm" class="btn-ghost text-sm">Cancelar</button>
                </div>
              </div>

              <!-- Lista -->
              <div v-if="customClassContentLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="classSteps.length === 0 && !showStepForm" class="p-12 text-center text-sm text-gray-400">
                <IconClipboard :size="32" class="mx-auto mb-3 opacity-20" />
                Sin pasos todavía. Crea el primero.
              </div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="(step, i) in classSteps" :key="step.id" class="flex items-start gap-4 px-6 py-4">
                  <span class="text-xs font-mono text-brand-teal flex-shrink-0 mt-0.5">{{ String(i + 1).padStart(2, '0') }}</span>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm font-semibold text-gray-900">{{ step.title }}</span>
                      <span v-if="step.show_whatsapp"
                            class="text-[10px] bg-emerald-50 text-brand-teal border border-brand-mint/30
                                   rounded-full px-2 py-0.5 font-medium flex-shrink-0">
                        WhatsApp
                      </span>
                    </div>
                    <p class="text-xs text-gray-400 mt-0.5 line-clamp-2">{{ step.body }}</p>
                    <div v-if="step.topics && step.topics.length > 0" class="flex flex-wrap gap-1.5 mt-2">
                      <span v-for="topic in step.topics" :key="topic"
                            class="text-[11px] bg-gray-50 border border-gray-100 rounded-full px-2.5 py-1 text-gray-500">
                        {{ topic }}
                      </span>
                    </div>
                  </div>
                  <div class="flex items-center gap-1 flex-shrink-0">
                    <button @click="startEditStep(step)"
                            class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                      <IconEdit :size="15" />
                    </button>
                    <button @click="deleteStep(step.id)"
                            class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300">
                      <IconTrash :size="15" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Crear / editar -->
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconMessageCircle :size="16" class="text-brand-mint" />
                  Planes ({{ claseTiers.length }})
                </div>
                <button @click="toggleNewTierForm"
                        class="btn-primary text-xs py-1.5 px-3">
                  <IconPlus :size="14" /> Nuevo
                </button>
              </div>

              <!-- Formulario crear/editar -->
              <div v-if="showTierForm" class="px-6 py-5 border-b border-gray-50 bg-gray-50/40">
                <h3 class="text-sm font-semibold text-gray-900 mb-4">
                  {{ isCreatingTier ? 'Nuevo plan' : 'Editar plan' }}
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Nombre *</span>
                    <input v-model="tierForm.name" type="text" placeholder="Ej: Ciclo inicial"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Número de sesiones *</span>
                    <input v-model.number="tierForm.sessions_count" type="number" min="1"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5 md:col-span-2">
                    <span class="text-xs font-medium text-gray-600">Descripción</span>
                    <textarea v-model="tierForm.description" rows="2"
                              placeholder="Frase corta describiendo el plan..."
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint resize-none"></textarea>
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Precio *</span>
                    <input v-model.number="tierForm.price" type="number" min="0" step="1000"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Precio USD (opcional)</span>
                    <input v-model.number="tierForm.price_usd" type="number" min="0" step="1"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Moneda</span>
                    <input v-model="tierForm.currency" type="text" placeholder="COP"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Orden de aparición</span>
                    <input v-model.number="tierForm.display_order" type="number" min="0"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <label class="flex items-center gap-2 md:col-span-2">
                    <input v-model="tierForm.featured" type="checkbox" class="rounded border-gray-300" />
                    <span class="text-xs font-medium text-gray-600">Destacar como "Más elegido"</span>
                  </label>
                </div>

                <div class="flex gap-2 mt-5">
                  <button @click="saveTier" :disabled="savingTier || !tierForm.name || !tierForm.sessions_count" class="btn-primary text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingTier" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingTier ? 'Guardando...' : (isCreatingTier ? 'Guardar plan' : 'Guardar cambios') }}
                  </button>
                  <button @click="closeTierForm" class="btn-ghost text-sm">Cancelar</button>
                </div>
              </div>

              <!-- Lista -->
              <div v-if="claseTiersLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="claseTiers.length === 0 && !showTierForm"
                   class="p-12 text-center text-sm text-gray-400">
                <IconMessageCircle :size="32" class="mx-auto mb-3 opacity-20" />
                Sin planes todavía. Crea el primero.
              </div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="tier in claseTiers" :key="tier.id"
                     class="flex items-center gap-4 px-6 py-4">
                  <!-- Info -->
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm font-semibold text-gray-900 truncate">{{ tier.name }}</span>
                      <span class="text-[10px] bg-emerald-50 text-brand-teal border border-brand-mint/30
                                   rounded-full px-2 py-0.5 font-medium flex-shrink-0">
                        {{ tier.sessions_count }} sesiones
                      </span>
                      <span v-if="tier.featured"
                            class="text-[10px] bg-amber-50 text-amber-600 border border-amber-200
                                   rounded-full px-2 py-0.5 font-medium flex-shrink-0">
                        Más elegido
                      </span>
                    </div>
                    <p v-if="tier.description" class="text-xs text-gray-400 mt-0.5 line-clamp-1">{{ tier.description }}</p>
                    <p class="text-xs text-gray-500 mt-1 font-medium">
                      ${{ Number(tier.price).toLocaleString('es-CO') }} {{ tier.currency }}
                      <span v-if="tier.price_usd" class="text-gray-400"> · ${{ tier.price_usd }} USD</span>
                    </p>
                  </div>

                  <!-- Order badge -->
                  <div class="flex items-center gap-1 text-xs text-gray-300 flex-shrink-0">
                    <IconGripVertical :size="14" />
                    {{ tier.display_order }}
                  </div>

                  <!-- Actions -->
                  <div class="flex items-center gap-1 flex-shrink-0">
                    <button @click="toggleTier(tier)"
                            :title="tier.is_active ? 'Desactivar' : 'Activar'"
                            :class="tier.is_active
                              ? 'text-brand-teal hover:text-red-400'
                              : 'text-gray-300 hover:text-brand-teal'"
                            class="transition-colors">
                      <component :is="tier.is_active ? IconToggleRight : IconToggleLeft" :size="26" />
                    </button>
                    <button @click="startEditTier(tier)"
                            class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                      <IconEdit :size="15" />
                    </button>
                    <button @click="deleteTier(tier.id)"
                            class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300">
                      <IconTrash :size="15" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- ── TIENDA (MATERIALES) ──────────────────────────────────── -->
          <template v-if="activeSection === 'materials'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Tienda</strong> de materiales
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">
                PDFs y recursos descargables con vista previa gratuita.
              </p>
            </div>

            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconShoppingBag :size="17" class="text-brand-mint" /> Materiales ({{ materials.length }})
                </div>
                <div class="flex items-center gap-2">
                  <button @click="startNewMaterial" class="btn-primary text-xs py-1.5 px-3">
                    <IconPlus :size="14" /> Nuevo material
                  </button>
                  <button @click="loadMaterials" class="text-gray-400 hover:text-brand-teal transition-colors">
                    <IconRefresh :size="16" />
                  </button>
                </div>
              </div>

              <div v-if="materialsLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="materials.length === 0" class="p-12 text-center text-sm text-gray-400">
                <IconShoppingBag :size="32" class="mx-auto mb-3 opacity-20" />
                Sin materiales todavía. Crea el primero.
              </div>

              <div v-else class="divide-y divide-gray-50">
                <div v-for="m in materials" :key="m.id" class="flex items-center gap-4 px-6 py-4">
                  <!-- Cover / PDF icon -->
                  <div class="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100 border border-gray-100 flex items-center justify-center">
                    <img v-if="m.cover_url" :src="m.cover_url" class="w-full h-full object-cover" />
                    <IconFileTypePdf v-else :size="22" class="text-gray-300" />
                  </div>

                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold text-gray-900 truncate">{{ m.title }}</div>
                    <div class="text-xs text-gray-400 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>{{ fmtCOP(m.price) }}</span>
                      <span v-if="m.page_count">· {{ m.page_count }} páginas</span>
                      <span v-if="m.file_size_bytes">· {{ fmtBytes(m.file_size_bytes) }}</span>
                      <span v-if="!m.file_path" class="text-amber-500 flex items-center gap-1">
                        <IconAlertTriangle :size="12" /> Sin PDF cargado
                      </span>
                      <span v-else-if="m.preview_status === 'pending' || generatingPreviewId === m.id"
                            class="text-amber-500 flex items-center gap-1">
                        <IconLoader2 :size="12" class="animate-spin" /> Generando vista previa...
                      </span>
                      <span v-else-if="m.preview_status === 'error'" class="text-red-500 flex items-center gap-1">
                        <IconAlertTriangle :size="12" /> Error al generar preview
                        <button @click="generateMaterialPreview(m.id)" class="underline hover:no-underline">Reintentar</button>
                      </span>
                      <span v-else-if="m.preview_status === 'ready'" class="text-brand-teal flex items-center gap-1">
                        <IconCheck :size="12" /> Preview lista ({{ m.preview_pages }} pág.)
                      </span>
                    </div>
                  </div>

                  <div class="flex items-center gap-2 flex-shrink-0">
                    <button @click="toggleMaterial(m)" :title="m.is_active ? 'Desactivar' : 'Activar'"
                            :class="['transition-colors', m.is_active ? 'text-brand-teal hover:text-red-400' : 'text-gray-300 hover:text-brand-teal']">
                      <component :is="m.is_active ? IconToggleRight : IconToggleLeft" :size="26" />
                    </button>
                    <button @click="startEditMaterial(m)"
                            class="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-brand-teal transition-colors text-gray-400">
                      <IconEdit :size="16" />
                    </button>
                    <button @click="deleteMaterial(m.id)"
                            class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-400">
                      <IconTrash :size="16" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- ── Modal crear / editar material ───────────────────────── -->
            <div v-if="showMaterialModal"
                 class="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center
                        overflow-y-auto px-4 py-10"
                 @click.self="closeMaterialModal">
              <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg">

                <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                  <h3 class="font-display text-lg font-light text-gray-900">
                    {{ isCreatingMaterial ? 'Nuevo material' : 'Editar material' }}
                  </h3>
                  <button @click="closeMaterialModal" class="text-gray-400 hover:text-gray-600 transition-colors">
                    <IconX :size="18" />
                  </button>
                </div>

                <div class="px-6 py-5 flex flex-col gap-5">

                  <!-- Portada -->
                  <div>
                    <div class="text-xs font-medium text-gray-600 mb-2">Imagen de portada</div>
                    <label class="block cursor-pointer">
                      <div :class="['relative rounded-xl overflow-hidden border-2 border-dashed transition-colors',
                                    materialCoverPreview ? 'border-brand-mint/40' : 'border-gray-200 hover:border-brand-mint/40']">
                        <img v-if="materialCoverPreview" :src="materialCoverPreview" class="w-full h-36 object-cover" />
                        <div v-else class="w-full h-36 flex flex-col items-center justify-center gap-2">
                          <IconPhoto :size="28" class="text-gray-300" />
                          <span class="text-xs text-gray-400">Haz clic para subir imagen</span>
                        </div>
                      </div>
                      <input type="file" accept="image/jpeg,image/png,image/webp"
                             class="hidden" @change="onMaterialCoverChange" />
                    </label>
                  </div>

                  <!-- PDF -->
                  <div>
                    <div class="text-xs font-medium text-gray-600 mb-2">Archivo PDF completo</div>
                    <label class="flex items-center gap-3 border-2 border-dashed rounded-xl px-4 py-3.5 cursor-pointer
                                  transition-colors border-gray-200 hover:border-brand-mint/40">
                      <IconUpload :size="18" class="text-gray-300 flex-shrink-0" />
                      <span class="text-xs text-gray-500 truncate flex-1">
                        {{ materialPdfFile ? materialPdfFile.name : (materialPdfName ?? 'Selecciona un PDF') }}
                      </span>
                      <input type="file" accept="application/pdf" class="hidden" @change="onMaterialPdfChange" />
                    </label>
                    <p class="text-xs text-gray-300 mt-1.5">
                      Al subir o reemplazar el PDF se genera automáticamente una vista previa con las primeras páginas.
                    </p>
                    <div v-if="!isCreatingMaterial && editingMaterial?.preview_status === 'error'"
                         class="mt-2 flex items-center gap-2 text-xs text-red-500">
                      <IconAlertTriangle :size="13" /> No se pudo generar la vista previa.
                      <button @click="editingMaterial && generateMaterialPreview(editingMaterial.id)"
                              class="underline hover:no-underline">Reintentar</button>
                    </div>
                  </div>

                  <!-- Título -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Título</span>
                    <input v-model="materialForm.title" type="text"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>

                  <!-- Descripción -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Descripción</span>
                    <textarea v-model="materialForm.description" rows="3"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none
                                     focus:border-brand-mint resize-none"></textarea>
                  </label>

                  <!-- Precio + Moneda -->
                  <div class="grid grid-cols-2 gap-3">
                    <label class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Precio</span>
                      <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                        <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                        <input v-model.number="materialForm.price" type="number" min="0"
                               class="flex-1 text-sm outline-none w-0" />
                      </div>
                    </label>
                    <div class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Moneda</span>
                      <BaseSelect v-model="materialForm.currency" :options="currencyOptions" />
                    </div>
                  </div>

                  <!-- Precio USD (PayPal) -->
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Precio USD (PayPal)</span>
                    <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                      <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                      <input v-model.number="materialForm.price_usd" type="number" min="0" step="0.01"
                             placeholder="Déjalo vacío para no ofrecer PayPal en este material"
                             class="flex-1 text-sm outline-none w-0" />
                    </div>
                  </label>

                  <!-- Páginas de preview + Estado -->
                  <div class="grid grid-cols-2 gap-3">
                    <label class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Páginas de vista previa</span>
                      <input v-model.number="materialForm.preview_pages" type="number" min="1"
                             class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                    </label>
                    <div class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Estado</span>
                      <button @click="materialForm.is_active = !materialForm.is_active"
                              :class="['flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors',
                                       materialForm.is_active
                                         ? 'border-brand-mint/40 bg-emerald-50 text-brand-teal'
                                         : 'border-gray-200 bg-gray-50 text-gray-400']">
                        <component :is="materialForm.is_active ? IconToggleRight : IconToggleLeft" :size="18" />
                        {{ materialForm.is_active ? 'Activo' : 'Inactivo' }}
                      </button>
                    </div>
                  </div>
                </div>

                <div class="px-6 py-4 border-t border-gray-50 flex gap-2">
                  <button @click="saveMaterial" :disabled="savingMaterial || !materialForm.title"
                          class="btn-primary flex-1 justify-center text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingMaterial" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingMaterial ? 'Guardando...' : (isCreatingMaterial ? 'Crear material' : 'Guardar cambios') }}
                  </button>
                  <button @click="closeMaterialModal" class="btn-ghost text-sm px-4">
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── CONFIGURACIÓN (CONTACTO + LEGAL) ────────────────────── -->
          <template v-if="activeSection === 'settings'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Configuración</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Contacto del footer y páginas legales del sitio público.</p>
            </div>

            <!-- Contacto -->
            <div class="card overflow-hidden">
              <div class="flex items-center gap-2 px-6 py-4 border-b border-gray-50 text-sm font-semibold text-gray-900">
                <IconSettings :size="16" class="text-brand-mint" />
                Contacto
              </div>
              <div v-if="settingsLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else class="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Número de WhatsApp (con indicativo, sin +)</span>
                  <input v-model="settingsForm.whatsapp_number" type="text" placeholder="573183929212"
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                </label>
                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Correo de contacto</span>
                  <input v-model="settingsForm.contact_email" type="email" placeholder="contacto@eresvoz.co"
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                </label>
                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                    <IconBrandInstagram :size="13" class="text-pink-500" /> Instagram (opcional)
                  </span>
                  <input v-model="settingsForm.instagram_url" type="url" placeholder="https://instagram.com/..."
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                </label>
                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                    <IconBrandYoutube :size="13" class="text-red-500" /> YouTube (opcional)
                  </span>
                  <input v-model="settingsForm.youtube_url" type="url" placeholder="https://youtube.com/@..."
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                </label>
                <div class="md:col-span-2">
                  <button @click="saveSettings" :disabled="savingSettings" class="btn-primary text-sm disabled:opacity-60">
                    <IconLoader2 v-if="savingSettings" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingSettings ? 'Guardando...' : 'Guardar contacto' }}
                  </button>
                </div>
              </div>
            </div>

            <!-- Páginas legales -->
            <div class="card overflow-hidden">
              <div class="flex items-center gap-2 px-6 py-4 border-b border-gray-50 text-sm font-semibold text-gray-900">
                <IconSettings :size="16" class="text-brand-mint" />
                Páginas legales
              </div>
              <div v-if="legalPagesLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="page in legalPages" :key="page.id" class="p-6 flex flex-col gap-3">
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Título ({{ page.slug }})</span>
                    <input v-model="page.title" type="text"
                           class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                  </label>
                  <label class="flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-gray-600">Contenido (usa una línea en blanco para separar párrafos)</span>
                    <textarea v-model="page.content" rows="10"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint resize-y"></textarea>
                  </label>
                  <button @click="saveLegalPage(page)" :disabled="savingLegalSlug === page.slug"
                          class="btn-primary text-sm w-fit disabled:opacity-60">
                    <IconLoader2 v-if="savingLegalSlug === page.slug" :size="15" class="animate-spin" />
                    <IconCheck v-else :size="15" />
                    {{ savingLegalSlug === page.slug ? 'Guardando...' : 'Guardar' }}
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── NEWSLETTER (SUSCRIPTORES) ─────────────────────────────── -->
          <template v-if="activeSection === 'newsletter'">
            <div>
              <h2 class="font-display text-xl font-light text-gray-900">
                <strong class="font-semibold">Newsletter</strong>
              </h2>
              <p class="text-xs text-gray-400 mt-0.5">Correos que se suscribieron desde el footer del sitio.</p>
            </div>

            <div class="card overflow-hidden">
              <div class="flex items-center gap-2 px-6 py-4 border-b border-gray-50 text-sm font-semibold text-gray-900">
                <IconMail :size="16" class="text-brand-mint" />
                Suscriptores ({{ newsletterSubscribers.length }})
              </div>
              <div v-if="newsletterLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
              <div v-else-if="newsletterSubscribers.length === 0" class="p-12 text-center text-sm text-gray-400">
                <IconMail :size="32" class="mx-auto mb-3 opacity-20" />
                Todavía no hay suscriptores.
              </div>
              <div v-else class="divide-y divide-gray-50">
                <div v-for="s in newsletterSubscribers" :key="s.id" class="flex items-center gap-4 px-6 py-3.5">
                  <div class="flex-1 min-w-0 text-sm text-gray-800 truncate">{{ s.email }}</div>
                  <div class="text-xs text-gray-400 flex-shrink-0">
                    {{ new Date(s.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) }}
                  </div>
                  <button @click="deleteNewsletterSubscriber(s.id)"
                          class="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-colors text-gray-300 flex-shrink-0">
                    <IconTrash :size="15" />
                  </button>
                </div>
              </div>
            </div>
          </template>

        </main>
      </div>
    </div>
</template>

<style scoped>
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
