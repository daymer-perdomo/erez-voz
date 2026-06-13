<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { IconBooks, IconUsers, IconLayoutDashboard, IconSparkles, IconShieldCog } from '@tabler/icons-vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <header class="navbar sticky top-0 z-50">
    <div class="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
      <RouterLink to="/" class="font-display text-xl font-semibold tracking-wide text-gray-900">
        eres<span class="text-brand-mint">·</span>voz
      </RouterLink>

      <nav class="flex items-center gap-6">
        <RouterLink
          to="/cursos"
          class="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors"
        >
          <IconBooks :size="15" class="text-brand-mint" />
          Cursos
        </RouterLink>
        <a href="#instructoras" class="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors">
          <IconUsers :size="15" class="text-brand-mint" />
          Instructoras
        </a>
        <RouterLink
          v-if="auth.isAuthenticated"
          to="/aula"
          class="flex items-center gap-1.5 text-sm font-medium text-gray-800 hover:text-gray-900 transition-colors"
        >
          <IconLayoutDashboard :size="15" class="text-brand-mint" />
          Mi Aula
        </RouterLink>
        <RouterLink
          v-if="auth.isAdmin"
          to="/admin"
          class="flex items-center gap-1.5 text-sm font-medium text-red-500 hover:text-red-600 transition-colors"
        >
          <IconShieldCog :size="15" />
          Admin
        </RouterLink>
      </nav>

      <div class="flex items-center gap-3">
        <RouterLink v-if="auth.isAuthenticated" to="/aula">
          <div class="w-7 h-7 rounded-full bg-gradient-to-br from-brand-mint to-brand-teal
                      flex items-center justify-center text-white text-xs font-semibold">
            {{ auth.avatarInitial }}
          </div>
        </RouterLink>
        <RouterLink v-else to="/auth">
          <button class="text-sm font-medium text-gray-800 hover:text-gray-900
                         bg-white/50 hover:bg-white/80 backdrop-blur-sm
                         border border-gray-300/50 hover:border-gray-400/60
                         px-4 py-1.5 rounded-full transition-all duration-200
                         flex items-center gap-1.5">
            <IconSparkles :size="13" class="text-brand-mint" />
            Comenzar
          </button>
        </RouterLink>
      </div>
    </div>
  </header>
</template>
