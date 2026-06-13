<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  IconBooks, IconUsers, IconLayoutDashboard, IconSparkles,
  IconShieldCog, IconLogout, IconUser,
} from '@tabler/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionsStore } from '@/stores/subscriptions'

const auth   = useAuthStore()
const subs   = useSubscriptionsStore()
const router = useRouter()

const menuOpen = ref(false)

function toggleMenu() { menuOpen.value = !menuOpen.value }
function closeMenu()  { menuOpen.value = false }

async function signOut() {
  closeMenu()
  await auth.signOut()
  subs.clear()
  router.push('/')
}
</script>

<template>
  <header class="navbar sticky top-0 z-50">
    <div class="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
      <RouterLink to="/" class="font-display text-xl font-semibold tracking-wide text-gray-900">
        eres<span class="text-brand-mint">·</span>voz
      </RouterLink>

      <nav class="flex items-center gap-6">
        <RouterLink to="/cursos"
          class="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors">
          <IconBooks :size="15" class="text-brand-mint" /> Cursos
        </RouterLink>
        <a href="#instructoras"
          class="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors">
          <IconUsers :size="15" class="text-brand-mint" /> Instructoras
        </a>
        <RouterLink v-if="auth.isAuthenticated" to="/aula"
          class="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors">
          <IconLayoutDashboard :size="15" class="text-brand-mint" /> Mi Aula
        </RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin"
          class="flex items-center gap-1.5 text-sm font-medium text-red-500 hover:text-red-600 transition-colors">
          <IconShieldCog :size="15" /> Admin
        </RouterLink>
      </nav>

      <div class="flex items-center gap-3">
        <!-- Avatar con dropdown -->
        <div v-if="auth.isAuthenticated" class="relative">
          <button @click="toggleMenu"
                  class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                         flex items-center justify-center text-white text-xs font-semibold
                         hover:ring-2 hover:ring-brand-mint/40 transition-all overflow-hidden">
            <img v-if="auth.avatarUrl" :src="auth.avatarUrl" class="w-full h-full object-cover" />
            <span v-else>{{ auth.avatarInitial }}</span>
          </button>

          <!-- Overlay to close on outside click -->
          <div v-if="menuOpen" class="fixed inset-0 z-40" @click="closeMenu" />

          <!-- Dropdown -->
          <Transition name="fade-down">
            <div v-if="menuOpen"
                 class="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl shadow-lg
                        border border-gray-100 py-1.5 z-50" @click.stop>
              <!-- User info -->
              <div class="px-4 py-2.5 border-b border-gray-50">
                <div class="text-sm font-medium text-gray-900 truncate">{{ auth.displayName }}</div>
                <div class="text-xs text-gray-400 truncate">{{ auth.user?.email }}</div>
              </div>
              <!-- Links -->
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

        <!-- Botón Comenzar (no autenticado) -->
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
    </div>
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
</style>
