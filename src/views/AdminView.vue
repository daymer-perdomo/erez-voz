<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  IconLayoutDashboard, IconUsers, IconCreditCard,
  IconCalendarEvent, IconBooks, IconEdit, IconTrash,
  IconPlus, IconCheck, IconX, IconBrandGoogle,
  IconClock, IconLink, IconRefresh, IconPhoto,
  IconToggleLeft, IconToggleRight, IconCurrencyDollar,
  IconDoor, IconCopy, IconExternalLink, IconLoader2,
} from '@tabler/icons-vue'
import { useRouter } from 'vue-router'
import { supabase } from '@/lib/supabase'

// ── Types ────────────────────────────────────────────────────────────────
type Profile = {
  id: string; email: string | null; full_name: string | null
  role: string; created_at: string
}
type SubRow = {
  id: string; status: string; starts_at: string; expires_at: string | null
  paypal_order_id: string | null
  profiles: { full_name: string | null; email: string | null } | null
  courses:  { title: string; price: number; currency: string } | null
}
type SessionRow = {
  id: string; starts_at: string; ends_at: string
  meet_link: string | null; platform: string
  courses: { title: string } | null
}
type Course = {
  id: string; title: string; description: string | null; level: string
  price: number; currency: string; cover_url: string | null; is_active: boolean
}

const router = useRouter()

// ── Section ──────────────────────────────────────────────────────────────
const activeSection = ref('dashboard')
const nav = [
  { id: 'dashboard',      label: 'Dashboard',        icon: IconLayoutDashboard },
  { id: 'users',          label: 'Usuarios',          icon: IconUsers },
  { id: 'subscriptions',  label: 'Suscripciones',     icon: IconCreditCard },
  { id: 'sessions',       label: 'Clases',            icon: IconCalendarEvent },
  { id: 'courses',        label: 'Cursos',            icon: IconBooks },
  { id: 'groupclasses',   label: 'Clases Grupales',   icon: IconDoor },
]

// ── Dashboard stats ──────────────────────────────────────────────────────
const stats = ref({ users: 0, activeSubs: 0, upcomingSessions: 0, revenue: 0 })

async function loadStats() {
  if (!supabase) return
  const [u, s, se] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('subscriptions').select('courses(price)', { count: 'exact' }).eq('status', 'active'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).gte('starts_at', new Date().toISOString()),
  ])
  stats.value.users           = u.count ?? 0
  stats.value.activeSubs      = s.count ?? 0
  stats.value.upcomingSessions = se.count ?? 0
  stats.value.revenue         = (s.data ?? []).reduce((acc, r: any) => acc + (r.courses?.price ?? 0), 0)
}

// ── Users ────────────────────────────────────────────────────────────────
const users        = ref<Profile[]>([])
const usersLoading = ref(false)
const editingUser  = ref<Profile | null>(null)
const editRole     = ref('estudiante')

async function loadUsers() {
  if (!supabase) return
  usersLoading.value = true
  const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
  users.value        = (data ?? []) as Profile[]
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

async function loadSubs() {
  if (!supabase) return
  subsLoading.value = true
  let q = supabase.from('subscriptions')
    .select('*, profiles(full_name, email), courses(title, price, currency)')
    .order('created_at', { ascending: false })
  if (subsFilter.value !== 'all') q = q.eq('status', subsFilter.value)
  const { data } = await q
  subs.value        = (data ?? []) as SubRow[]
  subsLoading.value = false
}

async function toggleSubStatus(sub: SubRow) {
  if (!supabase) return
  const next = sub.status === 'active' ? 'inactive' : 'active'
  await supabase.from('subscriptions').update({ status: next }).eq('id', sub.id)
  sub.status = next
}

// ── Sessions ─────────────────────────────────────────────────────────────
const sessions        = ref<SessionRow[]>([])
const sessionsLoading = ref(false)
const showNewSession  = ref(false)
const courses         = ref<Course[]>([])

const newSession = ref({
  course_id: '', starts_at: '', ends_at: '',
  meet_link: '', platform: 'Google Meet',
})

async function loadSessions() {
  if (!supabase) return
  sessionsLoading.value = true
  const { data } = await supabase.from('sessions')
    .select('*, courses(title)')
    .order('starts_at', { ascending: true })
  sessions.value        = (data ?? []) as SessionRow[]
  sessionsLoading.value = false
}

async function loadCourses() {
  if (!supabase) return
  const { data } = await supabase.from('courses').select('*').order('title')
  courses.value = (data ?? []) as Course[]
}

async function createSession() {
  if (!supabase || !newSession.value.course_id || !newSession.value.starts_at) return
  const { data } = await supabase.from('sessions').insert({
    course_id:  newSession.value.course_id,
    starts_at:  new Date(newSession.value.starts_at).toISOString(),
    ends_at:    newSession.value.ends_at
      ? new Date(newSession.value.ends_at).toISOString()
      : new Date(new Date(newSession.value.starts_at).getTime() + 60 * 60 * 1000).toISOString(),
    meet_link:  newSession.value.meet_link || null,
    platform:   newSession.value.platform,
  }).select('*, courses(title)').single()
  if (data) sessions.value.unshift(data as SessionRow)
  showNewSession.value = false
  newSession.value = { course_id: '', starts_at: '', ends_at: '', meet_link: '', platform: 'Google Meet' }
}

async function deleteSession(id: string) {
  if (!supabase || !confirm('¿Eliminar esta clase?')) return
  await supabase.from('sessions').delete().eq('id', id)
  sessions.value = sessions.value.filter(s => s.id !== id)
}

// ── Courses management ───────────────────────────────────────────────────
const coursesLoading = ref(false)
const editingCourse  = ref<Course | null>(null)
const courseForm     = ref({ title: '', description: '', level: 'beginner', price: 0, currency: 'COP', is_active: true })
const coverFile      = ref<File | null>(null)
const coverPreview   = ref<string | null>(null)
const savingCourse   = ref(false)

async function loadCoursesAdmin() {
  if (!supabase) return
  coursesLoading.value = true
  const { data } = await supabase.from('courses').select('*').order('created_at')
  courses.value        = (data ?? []) as Course[]
  coursesLoading.value = false
}

function startEditCourse(c: Course) {
  editingCourse.value = c
  courseForm.value    = {
    title:       c.title,
    description: c.description ?? '',
    level:       c.level,
    price:       c.price,
    currency:    c.currency,
    is_active:   c.is_active,
  }
  coverFile.value    = null
  coverPreview.value = c.cover_url
}

function onCoverChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  coverFile.value    = file
  coverPreview.value = URL.createObjectURL(file)
}

async function saveCourse() {
  if (!supabase || !editingCourse.value) return
  savingCourse.value = true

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
    is_active:   courseForm.value.is_active,
    cover_url,
  }).eq('id', editingCourse.value.id)

  const idx = courses.value.findIndex(c => c.id === editingCourse.value!.id)
  if (idx !== -1) courses.value[idx] = { ...courses.value[idx], ...courseForm.value, cover_url }

  savingCourse.value  = false
  editingCourse.value = null
  coverFile.value     = null
  coverPreview.value  = null
}

async function toggleCourse(course: Course) {
  if (!supabase) return
  await supabase.from('courses').update({ is_active: !course.is_active }).eq('id', course.id)
  course.is_active = !course.is_active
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

// ── Init ─────────────────────────────────────────────────────────────────
async function switchSection(id: string) {
  activeSection.value = id
  if (id === 'dashboard')     { await loadStats() }
  if (id === 'users')         { await loadUsers() }
  if (id === 'subscriptions') { await loadSubs() }
  if (id === 'sessions')      { await Promise.all([loadSessions(), loadCourses()]) }
  if (id === 'courses')       { await loadCoursesAdmin() }
  if (id === 'groupclasses')  { await Promise.all([loadGroupClasses(), loadCourses()]) }
}

onMounted(() => switchSection('dashboard'))
</script>

<template>
  <div class="min-h-screen bg-gray-50">
    <div class="max-w-7xl mx-auto px-6 py-8">

      <div class="mb-7">
        <div class="text-xs font-medium tracking-[2px] uppercase text-red-400 mb-1">Panel de administración</div>
        <h1 class="font-display font-light text-3xl text-gray-900">
          Admin <em class="text-brand-teal">eres·voz</em>
        </h1>
      </div>

      <div class="flex gap-5 items-start">

        <!-- Sidebar -->
        <aside class="w-52 flex-shrink-0 hidden md:flex flex-col gap-1">
          <button v-for="item in nav" :key="item.id"
                  class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm
                         transition-all duration-150 text-left w-full"
                  :class="activeSection === item.id
                    ? 'bg-emerald-50 border border-brand-mint/30 text-gray-900 font-medium'
                    : 'text-gray-500 hover:bg-white hover:text-gray-800'"
                  @click="switchSection(item.id)">
            <component :is="item.icon" :size="17"
                       :class="activeSection === item.id ? 'text-brand-mint' : 'text-gray-300'" />
            {{ item.label }}
          </button>
        </aside>

        <main class="flex-1 flex flex-col gap-4 min-w-0">

          <!-- ── DASHBOARD ─────────────────────────────────────────────── -->
          <template v-if="activeSection === 'dashboard'">
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div class="card p-5">
                <div class="text-xs text-gray-400 mb-1">Usuarios totales</div>
                <div class="font-display text-3xl font-light text-gray-900">{{ stats.users }}</div>
              </div>
              <div class="card p-5">
                <div class="text-xs text-gray-400 mb-1">Suscripciones activas</div>
                <div class="font-display text-3xl font-light text-brand-teal">{{ stats.activeSubs }}</div>
              </div>
              <div class="card p-5">
                <div class="text-xs text-gray-400 mb-1">Clases próximas</div>
                <div class="font-display text-3xl font-light text-gray-900">{{ stats.upcomingSessions }}</div>
              </div>
              <div class="card p-5">
                <div class="text-xs text-gray-400 mb-1">Ingresos activos</div>
                <div class="font-display text-xl font-light text-gray-900">{{ fmtCOP(stats.revenue) }}</div>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="card p-5 cursor-pointer hover:border-brand-mint/40 transition-colors"
                   @click="switchSection('users')">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-1">
                  <IconUsers :size="16" class="text-brand-mint" /> Usuarios
                </div>
                <p class="text-xs text-gray-400">Gestiona roles, edita y elimina cuentas.</p>
              </div>
              <div class="card p-5 cursor-pointer hover:border-brand-mint/40 transition-colors"
                   @click="switchSection('sessions')">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900 mb-1">
                  <IconCalendarEvent :size="16" class="text-brand-mint" /> Clases
                </div>
                <p class="text-xs text-gray-400">Crea clases en vivo con link de Google Meet.</p>
              </div>
            </div>
          </template>

          <!-- ── USUARIOS ──────────────────────────────────────────────── -->
          <template v-if="activeSection === 'users'">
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
                <select v-model="editRole"
                        class="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm
                               focus:border-brand-mint outline-none bg-white mb-5">
                  <option value="estudiante">Estudiante</option>
                  <option value="instructor">Instructor</option>
                  <option value="admin">Admin</option>
                </select>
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
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconCreditCard :size="17" class="text-brand-mint" /> Suscripciones
                </div>
                <div class="flex items-center gap-2">
                  <select v-model="subsFilter" @change="loadSubs"
                          class="text-xs border border-gray-200 rounded-lg px-2 py-1.5 outline-none">
                    <option value="all">Todas</option>
                    <option value="active">Activas</option>
                    <option value="inactive">Inactivas</option>
                  </select>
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

          <!-- ── CLASES ─────────────────────────────────────────────────── -->
          <template v-if="activeSection === 'sessions'">
            <div class="flex items-center justify-between">
              <div class="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <IconCalendarEvent :size="17" class="text-brand-mint" /> Clases programadas
              </div>
              <button @click="showNewSession = !showNewSession" class="btn-primary text-sm">
                <IconPlus :size="15" /> Nueva clase
              </button>
            </div>

            <!-- Form nueva clase -->
            <div v-if="showNewSession" class="card p-6">
              <h3 class="font-display text-base font-medium text-gray-900 mb-4">Programar clase</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Curso</span>
                  <select v-model="newSession.course_id"
                          class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint">
                    <option value="" disabled>Selecciona un curso</option>
                    <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.title }}</option>
                  </select>
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Plataforma</span>
                  <select v-model="newSession.platform"
                          class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint">
                    <option>Google Meet</option>
                    <option>Zoom</option>
                    <option>Microsoft Teams</option>
                  </select>
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Inicio</span>
                  <input v-model="newSession.starts_at" type="datetime-local"
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Fin (opcional)</span>
                  <input v-model="newSession.ends_at" type="datetime-local"
                         class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint" />
                </label>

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
                <button @click="createSession" class="btn-primary text-sm">
                  <IconCheck :size="15" /> Guardar clase
                </button>
                <button @click="showNewSession = false" class="btn-ghost text-sm">
                  Cancelar
                </button>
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
            <div class="card overflow-hidden">
              <div class="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div class="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <IconBooks :size="17" class="text-brand-mint" /> Cursos ({{ courses.length }})
                </div>
                <button @click="loadCoursesAdmin" class="text-gray-400 hover:text-brand-teal transition-colors">
                  <IconRefresh :size="16" />
                </button>
              </div>

              <div v-if="coursesLoading" class="p-8 text-center text-sm text-gray-400">Cargando...</div>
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
                  </div>
                </div>
              </div>
            </div>

            <!-- ── Modal editar curso ──────────────────────────────────── -->
            <div v-if="editingCourse"
                 class="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center
                        overflow-y-auto px-4 py-10"
                 @click.self="editingCourse = null">
              <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg">

                <!-- Header -->
                <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                  <h3 class="font-display text-lg font-light text-gray-900">Editar curso</h3>
                  <button @click="editingCourse = null" class="text-gray-400 hover:text-gray-600 transition-colors">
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
                    <label class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Nivel</span>
                      <select v-model="courseForm.level"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint bg-white">
                        <option value="beginner">Básico</option>
                        <option value="intermediate">Intermedio</option>
                        <option value="advanced">Avanzado</option>
                      </select>
                    </label>

                    <label class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Precio</span>
                      <div class="flex items-center border border-gray-200 rounded-xl px-3 py-2.5 gap-1.5 focus-within:border-brand-mint transition-colors">
                        <IconCurrencyDollar :size="14" class="text-gray-300 flex-shrink-0" />
                        <input v-model.number="courseForm.price" type="number" min="0"
                               class="flex-1 text-sm outline-none w-0" />
                      </div>
                    </label>
                  </div>

                  <!-- Moneda + Estado -->
                  <div class="grid grid-cols-2 gap-3">
                    <label class="flex flex-col gap-1.5">
                      <span class="text-xs font-medium text-gray-600">Moneda</span>
                      <select v-model="courseForm.currency"
                              class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-brand-mint bg-white">
                        <option>COP</option>
                        <option>USD</option>
                        <option>EUR</option>
                      </select>
                    </label>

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
                </div>

                <!-- Footer -->
                <div class="px-6 py-4 border-t border-gray-50 flex gap-2">
                  <button @click="saveCourse" :disabled="savingCourse"
                          class="btn-primary flex-1 justify-center text-sm disabled:opacity-60">
                    <IconCheck :size="15" />
                    {{ savingCourse ? 'Guardando...' : 'Guardar cambios' }}
                  </button>
                  <button @click="editingCourse = null" class="btn-ghost text-sm px-4">
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- ── CLASES GRUPALES ───────────────────────────────────────── -->
          <template v-if="activeSection === 'groupclasses'">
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

                <label class="flex flex-col gap-1.5">
                  <span class="text-xs font-medium text-gray-600">Curso asociado</span>
                  <select v-model="newClass.course_id"
                          class="border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none
                                 focus:border-brand-mint bg-white">
                    <option value="">Sin curso (acceso libre)</option>
                    <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.title }}</option>
                  </select>
                </label>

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

        </main>
      </div>
    </div>
  </div>
</template>
