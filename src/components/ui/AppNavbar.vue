<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { RouterLink, useRouter, useRoute } from 'vue-router'
import {
  IconBooks, IconUsers, IconLayoutDashboard, IconSparkles,
  IconShieldCog, IconLogout, IconUser, IconWaveSine,
  IconMenu2, IconX, IconHome, IconShoppingBag, IconArrowRight, IconMusic,
} from '@tabler/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionsStore } from '@/stores/subscriptions'
import { useMaterialPurchasesStore } from '@/stores/materialPurchases'
import { useCoursesStore } from '@/stores/courses'
import { useMaterialsStore } from '@/stores/materials'
import { useInstructorsStore } from '@/stores/instructors'
import { useTechniquesStore } from '@/stores/techniques'
import AppLogo from '@/components/ui/AppLogo.vue'

const auth      = useAuthStore()
const subs      = useSubscriptionsStore()
const purchases = useMaterialPurchasesStore()
const coursesStore     = useCoursesStore()
const materialsStore   = useMaterialsStore()
const instructorsStore = useInstructorsStore()
const techniquesStore  = useTechniquesStore()
const router = useRouter()
const route  = useRoute()

const menuOpen   = ref(false)
const mobileOpen = ref(false)

// ── Mega-menu (preview on hover) ────────────────────────────────────────
const activeMenu = ref<string | null>(null)
let closeTimer: ReturnType<typeof setTimeout> | null = null

function openMegaMenu(id: string) {
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null }
  activeMenu.value = id
  if (id === 'cursos' && coursesStore.courses.length === 0) coursesStore.fetchCourses()
  if (id === 'tienda' && materialsStore.materials.length === 0) materialsStore.fetchMaterials()
  if (id === 'instructoras' && instructorsStore.instructors.length === 0) instructorsStore.fetchInstructors()
  if (id === 'tecnicas' && techniquesStore.groups.length === 0) techniquesStore.fetchGroups()
}
function scheduleCloseMegaMenu() {
  closeTimer = setTimeout(() => { activeMenu.value = null }, 150)
}
function cancelCloseMegaMenu() {
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null }
}
function closeMegaMenuNow() {
  if (closeTimer) { clearTimeout(closeTimer); closeTimer = null }
  activeMenu.value = null
}

function toggleMenu()   { menuOpen.value = !menuOpen.value }
function closeMenu()    { menuOpen.value = false }
function toggleMobile() { mobileOpen.value = !mobileOpen.value }
function closeMobile()  { mobileOpen.value = false }

async function goToSection(id: string) {
  closeMenu()
  closeMobile()
  closeMegaMenuNow()
  if (route.path !== '/') {
    await router.push('/')
    await nextTick()
  }
  setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }, 80)
}

async function signOut() {
  closeMenu()
  closeMobile()
  await auth.signOut()
  subs.clear()
  purchases.clear()
  router.push('/')
}

// Active helpers
const isActive = (path: string) => route.path === path
const isSection = (id: string) => route.path === '/' && route.hash === `#${id}`

const tabClass =
  'flex items-center gap-1.5 text-sm px-3.5 py-2 rounded-full transition-all duration-150 whitespace-nowrap'
const tabActive   = `${tabClass} font-semibold text-brand-teal bg-white shadow-sm`
const tabInactive = `${tabClass} font-medium text-gray-500 hover:text-gray-900 hover:bg-white/70`

const linkClass = computed(() => (path: string) =>
  isActive(path) ? tabActive : tabInactive
)

const sectionClass = computed(() => (id: string) =>
  isSection(id) ? tabActive : tabInactive
)
</script>

<template>
  <header class="navbar sticky top-0 z-50">
    <div class="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">

      <!-- Logo -->
      <RouterLink to="/" class="shrink-0 flex items-center">
        <AppLogo :height="32" />
      </RouterLink>

      <!-- Desktop nav -->
      <nav class="hidden md:flex items-center gap-0.5 bg-gray-50 border border-gray-100 rounded-full p-1">
        <RouterLink to="/" :class="linkClass('/')">
          <IconHome :size="16" class="shrink-0" /> Inicio
        </RouterLink>
        <RouterLink to="/cursos" :class="linkClass('/cursos')"
          @mouseenter="openMegaMenu('cursos')" @mouseleave="scheduleCloseMegaMenu" @click="closeMegaMenuNow">
          <IconBooks :size="16" class="shrink-0" /> Cursos
        </RouterLink>
        <RouterLink to="/tienda" :class="linkClass('/tienda')"
          @mouseenter="openMegaMenu('tienda')" @mouseleave="scheduleCloseMegaMenu" @click="closeMegaMenuNow">
          <IconShoppingBag :size="16" class="shrink-0" /> Tienda
        </RouterLink>
        <button @click="goToSection('tecnicas')" :class="sectionClass('tecnicas')"
          @mouseenter="openMegaMenu('tecnicas')" @mouseleave="scheduleCloseMegaMenu">
          <IconWaveSine :size="16" class="shrink-0" /> Técnicas
        </button>
        <button @click="goToSection('instructoras')" :class="sectionClass('instructoras')"
          @mouseenter="openMegaMenu('instructoras')" @mouseleave="scheduleCloseMegaMenu">
          <IconUsers :size="16" class="shrink-0" /> Instructoras
        </button>
        <RouterLink v-if="auth.isAuthenticated" to="/aula" :class="linkClass('/aula')">
          <IconLayoutDashboard :size="16" class="shrink-0" /> Mi Aula
        </RouterLink>
      </nav>

      <!-- Mega-menu preview panel (full viewport width) -->
      <Transition name="fade-down">
        <div v-if="activeMenu" @mouseenter="cancelCloseMegaMenu" @mouseleave="scheduleCloseMegaMenu"
             class="hidden md:block absolute inset-x-0 top-full bg-white border-t border-gray-100 shadow-xl">
          <div class="max-w-6xl mx-auto px-6 py-8">

            <!-- Cursos -->
            <div v-if="activeMenu === 'cursos'">
              <div class="flex items-center justify-between mb-5">
                <h3 class="font-display text-lg font-medium text-gray-900">Cursos disponibles</h3>
                <RouterLink to="/cursos" @click="closeMegaMenuNow"
                  class="text-sm text-brand-teal hover:underline flex items-center gap-1">
                  Ver todos <IconArrowRight :size="14" />
                </RouterLink>
              </div>
              <div v-if="coursesStore.loading" class="py-8 text-center text-sm text-gray-400">Cargando...</div>
              <p v-else-if="coursesStore.courses.length === 0" class="text-sm text-gray-400">
                Aún no hay cursos disponibles.
              </p>
              <div v-else class="grid grid-cols-3 gap-3">
                <RouterLink v-for="course in coursesStore.courses.slice(0, 3)" :key="course.id"
                  :to="`/cursos/${course.id}`" @click="closeMegaMenuNow"
                  class="flex gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors group">
                  <div class="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                    <img v-if="course.cover_url" :src="course.cover_url" class="w-full h-full object-cover" />
                    <div v-else class="w-full h-full flex items-center justify-center">
                      <IconMusic :size="20" class="text-gray-300" />
                    </div>
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-medium text-gray-900 truncate group-hover:text-brand-teal transition-colors">
                      {{ course.title }}
                    </div>
                    <div class="text-xs text-gray-400 mt-1">${{ course.price.toLocaleString('es-CO') }} {{ course.currency }}</div>
                  </div>
                </RouterLink>
              </div>
            </div>

            <!-- Tienda -->
            <div v-if="activeMenu === 'tienda'">
              <div class="flex items-center justify-between mb-5">
                <h3 class="font-display text-lg font-medium text-gray-900">Materiales de la tienda</h3>
                <RouterLink to="/tienda" @click="closeMegaMenuNow"
                  class="text-sm text-brand-teal hover:underline flex items-center gap-1">
                  Ver toda la tienda <IconArrowRight :size="14" />
                </RouterLink>
              </div>
              <div v-if="materialsStore.loading" class="py-8 text-center text-sm text-gray-400">Cargando...</div>
              <p v-else-if="materialsStore.materials.length === 0" class="text-sm text-gray-400">
                Aún no hay materiales disponibles.
              </p>
              <div v-else class="grid grid-cols-3 gap-3">
                <RouterLink v-for="material in materialsStore.materials.slice(0, 3)" :key="material.id"
                  :to="`/tienda/${material.id}`" @click="closeMegaMenuNow"
                  class="flex gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors group">
                  <div class="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                    <img v-if="material.cover_url" :src="material.cover_url" class="w-full h-full object-cover" />
                    <div v-else class="w-full h-full flex items-center justify-center">
                      <IconBooks :size="20" class="text-gray-300" />
                    </div>
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-medium text-gray-900 truncate group-hover:text-brand-teal transition-colors">
                      {{ material.title }}
                    </div>
                    <div class="text-xs text-gray-400 mt-1">${{ material.price.toLocaleString('es-CO') }} {{ material.currency }}</div>
                  </div>
                </RouterLink>
              </div>
            </div>

            <!-- Instructoras -->
            <div v-if="activeMenu === 'instructoras'">
              <div class="flex items-center justify-between mb-5">
                <h3 class="font-display text-lg font-medium text-gray-900">Nuestras instructoras</h3>
                <button @click="goToSection('instructoras')"
                  class="text-sm text-brand-teal hover:underline flex items-center gap-1">
                  Ver todas <IconArrowRight :size="14" />
                </button>
              </div>
              <div v-if="instructorsStore.loading" class="py-8 text-center text-sm text-gray-400">Cargando...</div>
              <p v-else-if="instructorsStore.instructors.length === 0" class="text-sm text-gray-400">
                Aún no hay instructoras publicadas.
              </p>
              <div v-else class="grid grid-cols-3 gap-3">
                <button v-for="inst in instructorsStore.instructors.slice(0, 3)" :key="inst.id"
                  @click="goToSection('instructoras')"
                  class="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors group text-left">
                  <div class="w-12 h-12 rounded-full overflow-hidden bg-gradient-to-br from-brand-mint to-brand-teal flex-shrink-0">
                    <img v-if="inst.photo_url" :src="inst.photo_url" class="w-full h-full object-cover" />
                    <div v-else class="w-full h-full flex items-center justify-center">
                      <IconUser :size="18" class="text-white" />
                    </div>
                  </div>
                  <div class="min-w-0">
                    <div class="text-sm font-medium text-gray-900 truncate group-hover:text-brand-teal transition-colors">
                      {{ inst.full_name }}
                    </div>
                    <div v-if="inst.specialty" class="text-xs text-gray-400 mt-0.5 truncate">{{ inst.specialty }}</div>
                  </div>
                </button>
              </div>
            </div>

            <!-- Técnicas -->
            <div v-if="activeMenu === 'tecnicas'">
              <div class="flex items-center justify-between mb-5">
                <h3 class="font-display text-lg font-medium text-gray-900">Técnicas y enfoques</h3>
                <button @click="goToSection('tecnicas')"
                  class="text-sm text-brand-teal hover:underline flex items-center gap-1">
                  Ver metodología completa <IconArrowRight :size="14" />
                </button>
              </div>
              <div class="grid grid-cols-3 gap-3">
                <button v-for="(group, gi) in techniquesStore.groups" :key="group.id"
                  @click="goToSection('tecnicas')"
                  class="p-4 rounded-xl bg-gray-50 hover:bg-emerald-50 transition-colors text-left">
                  <span class="text-xs font-mono text-brand-teal">{{ String(gi + 1).padStart(2, '0') }}</span>
                  <div class="text-sm font-medium text-gray-900 mt-1">{{ group.name }}</div>
                  <div class="text-xs text-gray-400 mt-1 leading-relaxed">{{ group.description }}</div>
                </button>
              </div>
            </div>

          </div>
        </div>
      </Transition>

      <!-- Desktop right: admin badge, avatar or CTA -->
      <div class="hidden md:flex items-center gap-3">
        <RouterLink v-if="auth.isAdmin" to="/admin"
          class="flex items-center gap-1.5 text-xs font-semibold text-red-600
                 bg-red-50 hover:bg-red-100 border border-red-100
                 px-3 py-1.5 rounded-full transition-colors">
          <IconShieldCog :size="14" /> Admin
        </RouterLink>
        <span v-if="auth.isAuthenticated" class="w-px h-6 bg-gray-200" aria-hidden="true" />
        <!-- Avatar con dropdown -->
        <div v-if="auth.isAuthenticated" class="relative">
          <button @click="toggleMenu"
                  class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                         flex items-center justify-center text-white text-xs font-semibold
                         hover:ring-2 hover:ring-brand-mint/40 transition-all overflow-hidden">
            <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
            <span v-else>{{ auth.avatarInitial }}</span>
          </button>

          <div v-if="menuOpen" class="fixed inset-0 z-40" @click="closeMenu" />

          <Transition name="fade-down">
            <div v-if="menuOpen"
                 class="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl shadow-lg
                        border border-gray-100 py-1.5 z-50" @click.stop>
              <div class="px-4 py-2.5 border-b border-gray-50">
                <div class="text-sm font-medium text-gray-900 truncate">{{ auth.displayName }}</div>
                <div class="text-xs text-gray-400 truncate">{{ auth.user?.email }}</div>
              </div>
              <RouterLink to="/aula" @click="closeMenu"
                class="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700
                       hover:bg-gray-50 transition-colors">
                <IconUser :size="15" class="text-gray-400" /> Mi perfil y aula
              </RouterLink>
              <button @click="signOut"
                      class="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500
                             hover:bg-red-50 transition-colors">
                <IconLogout :size="15" /> Cerrar sesión
              </button>
            </div>
          </Transition>
        </div>

        <!-- Botón Comenzar -->
        <RouterLink v-else to="/auth">
          <button class="text-sm font-medium text-gray-800 hover:text-gray-900
                         bg-white/50 hover:bg-white/80 backdrop-blur-sm
                         border border-gray-300/50 hover:border-gray-400/60
                         px-4 py-1.5 rounded-full transition-all duration-200
                         flex items-center gap-1.5">
            <IconSparkles :size="13" class="text-brand-mint" /> Comenzar
          </button>
        </RouterLink>
      </div>

      <!-- Mobile right: avatar + hamburger -->
      <div class="flex md:hidden items-center gap-2">
        <div v-if="auth.isAuthenticated"
             class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                    flex items-center justify-center text-white text-xs font-semibold overflow-hidden">
          <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
          <span v-else>{{ auth.avatarInitial }}</span>
        </div>
        <button @click="toggleMobile"
                class="w-8 h-8 flex items-center justify-center rounded-lg
                       text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors">
          <IconX v-if="mobileOpen" :size="20" />
          <IconMenu2 v-else :size="20" />
        </button>
      </div>
    </div>

    <!-- Mobile drawer -->
    <Transition name="slide-down">
      <div v-if="mobileOpen"
           class="md:hidden bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-lg">
        <nav class="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-1">

          <!-- User info (si está autenticado) -->
          <div v-if="auth.isAuthenticated" class="flex items-center gap-3 pb-3 mb-1 border-b border-gray-100">
            <div class="w-9 h-9 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                        flex items-center justify-center text-white text-xs font-semibold overflow-hidden shrink-0">
              <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
              <span v-else>{{ auth.avatarInitial }}</span>
            </div>
            <div class="min-w-0">
              <div class="text-sm font-medium text-gray-900 truncate">{{ auth.displayName }}</div>
              <div class="text-xs text-gray-400 truncate">{{ auth.user?.email }}</div>
            </div>
          </div>

          <!-- Links -->
          <RouterLink to="/" @click="closeMobile"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors"
            :class="isActive('/') ? 'bg-brand-mint/10 text-brand-mint font-semibold' : 'text-gray-700 hover:bg-gray-50'">
            <IconHome :size="18" class="shrink-0" /> Inicio
          </RouterLink>

          <RouterLink to="/cursos" @click="closeMobile"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors"
            :class="isActive('/cursos') ? 'bg-brand-mint/10 text-brand-mint font-semibold' : 'text-gray-700 hover:bg-gray-50'">
            <IconBooks :size="18" class="shrink-0" /> Cursos
          </RouterLink>

          <RouterLink to="/tienda" @click="closeMobile"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors"
            :class="isActive('/tienda') ? 'bg-brand-mint/10 text-brand-mint font-semibold' : 'text-gray-700 hover:bg-gray-50'">
            <IconShoppingBag :size="18" class="shrink-0" /> Tienda
          </RouterLink>

          <button @click="goToSection('tecnicas')"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors w-full text-left"
            :class="isSection('tecnicas') ? 'bg-brand-mint/10 text-brand-mint font-semibold' : 'text-gray-700 hover:bg-gray-50'">
            <IconWaveSine :size="18" class="shrink-0" /> Técnicas y enfoques
          </button>

          <button @click="goToSection('instructoras')"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors w-full text-left"
            :class="isSection('instructoras') ? 'bg-brand-mint/10 text-brand-mint font-semibold' : 'text-gray-700 hover:bg-gray-50'">
            <IconUsers :size="18" class="shrink-0" /> Instructoras
          </button>

          <RouterLink v-if="auth.isAuthenticated" to="/aula" @click="closeMobile"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors"
            :class="isActive('/aula') ? 'bg-brand-mint/10 text-brand-mint font-semibold' : 'text-gray-700 hover:bg-gray-50'">
            <IconLayoutDashboard :size="18" class="shrink-0" /> Mi Aula
          </RouterLink>

          <RouterLink v-if="auth.isAdmin" to="/admin" @click="closeMobile"
            class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-red-500 hover:bg-red-50">
            <IconShieldCog :size="18" class="shrink-0" /> Admin
          </RouterLink>

          <!-- Footer del drawer -->
          <div class="mt-2 pt-3 border-t border-gray-100">
            <button v-if="auth.isAuthenticated" @click="signOut"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-xl w-full text-left
                           text-red-500 hover:bg-red-50 transition-colors text-sm">
              <IconLogout :size="18" class="shrink-0" /> Cerrar sesión
            </button>
            <RouterLink v-else to="/auth" @click="closeMobile"
              class="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl
                     bg-gradient-to-r from-brand-mint to-brand-teal text-white text-sm font-medium
                     hover:opacity-90 transition-opacity">
              <IconSparkles :size="15" /> Comenzar
            </RouterLink>
          </div>
        </nav>
      </div>
    </Transition>
  </header>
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

.slide-down-enter-active,
.slide-down-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.slide-down-enter-from,
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
