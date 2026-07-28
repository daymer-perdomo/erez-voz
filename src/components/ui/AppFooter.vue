<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  IconBrandWhatsapp, IconMail, IconArrowRight, IconLoader2,
  IconBrandInstagram, IconBrandYoutube,
} from '@tabler/icons-vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import { useSiteSettingsStore } from '@/stores/siteSettings'
import { supabase } from '@/lib/supabase'

const siteSettings = useSiteSettingsStore()
onMounted(() => siteSettings.fetchSettings())

const email = ref('')
const subscribeState = ref<'idle' | 'submitting' | 'success' | 'error'>('idle')
const subscribeError = ref<string | null>(null)

async function subscribe() {
  if (!email.value || subscribeState.value === 'submitting' || !supabase) return
  if (!/^\S+@\S+\.\S+$/.test(email.value)) {
    subscribeError.value = 'Ingresa un correo válido.'
    subscribeState.value = 'error'
    return
  }
  subscribeState.value = 'submitting'
  subscribeError.value = null
  // Código 23505 = correo ya suscrito (constraint unique) — lo tratamos como éxito, no como error.
  const { error } = await supabase.from('newsletter_subscribers').insert({ email: email.value })
  if (error && error.code !== '23505') {
    subscribeError.value = 'No se pudo completar la suscripción. Intenta de nuevo.'
    subscribeState.value = 'error'
    return
  }
  email.value = ''
  subscribeState.value = 'success'
}
</script>

<template>
  <footer class="bg-white border-t border-gray-100">

    <!-- Newsletter strip — tono neutro a propósito: el footer es el mismo bajo cualquier
         página (fría o cálida), así que no compite con la paleta de la sección anterior. -->
    <div class="bg-gray-50 border-b border-gray-100">
      <div class="max-w-6xl mx-auto px-6 py-12 flex flex-col md:flex-row items-center
                  justify-between gap-8">
        <div>
          <h3 class="font-display text-2xl font-light text-gray-900 mb-1">
            Únete a nuestro <em class="text-brand-teal">newsletter</em>
          </h3>
          <p class="text-sm text-gray-400">Novedades, técnicas y contenido exclusivo para tu voz.</p>
        </div>

        <div class="w-full md:w-auto">
          <div v-if="subscribeState !== 'success'" class="flex flex-col gap-1.5">
            <div class="flex gap-2">
              <div class="flex items-center gap-2 border rounded-xl px-4 py-2.5
                          bg-white focus-within:border-brand-mint transition-colors w-full md:w-72"
                   :class="subscribeState === 'error' ? 'border-red-300' : 'border-gray-200'">
                <IconMail :size="16" class="text-gray-300 flex-shrink-0" />
                <input v-model="email" type="email" placeholder="Ingresa tu correo electrónico"
                       class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300"
                       @keyup.enter="subscribe" />
              </div>
              <button @click="subscribe" :disabled="subscribeState === 'submitting'"
                      class="btn-primary flex-shrink-0 disabled:opacity-60">
                <IconLoader2 v-if="subscribeState === 'submitting'" :size="16" class="animate-spin" />
                <IconArrowRight v-else :size="16" />
              </button>
            </div>
            <p v-if="subscribeState === 'error' && subscribeError" class="text-xs text-red-500">{{ subscribeError }}</p>
          </div>
          <div v-else class="text-sm text-brand-teal font-medium flex items-center gap-2">
            <span class="w-5 h-5 rounded-full bg-brand-mint/30 flex items-center justify-center text-xs">✓</span>
            ¡Gracias por suscribirte! Ya quedaste registrado.
          </div>
        </div>
      </div>
    </div>

    <!-- Main footer -->
    <div class="max-w-6xl mx-auto px-6 py-12 flex flex-col md:flex-row items-start
                justify-between gap-10">
      <div class="max-w-xs">
        <div class="mb-3">
          <AppLogo :height="28" />
        </div>
        <p class="text-sm text-gray-400 leading-relaxed mb-5">
          Cursos vocales en vivo con análisis de tono en tiempo real. Tu voz, perfeccionada.
        </p>
        <div class="flex flex-col gap-2">
          <a :href="`https://wa.me/${siteSettings.whatsappNumber}`" target="_blank" rel="noopener"
             class="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-brand-teal transition-colors">
            <IconBrandWhatsapp :size="16" class="text-green-500" />
            {{ siteSettings.whatsappNumber.replace(/^57/, '') }}
          </a>
          <span class="inline-flex items-center gap-2 text-sm text-gray-500">
            <IconMail :size="16" class="text-brand-mint" />
            {{ siteSettings.contactEmail }}
          </span>
        </div>

        <div v-if="siteSettings.instagramUrl || siteSettings.youtubeUrl" class="flex items-center gap-3 mt-4">
          <a v-if="siteSettings.instagramUrl" :href="siteSettings.instagramUrl" target="_blank" rel="noopener"
             class="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center
                    text-gray-400 hover:text-pink-500 hover:border-pink-200 transition-colors">
            <IconBrandInstagram :size="16" />
          </a>
          <a v-if="siteSettings.youtubeUrl" :href="siteSettings.youtubeUrl" target="_blank" rel="noopener"
             class="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center
                    text-gray-400 hover:text-red-500 hover:border-red-200 transition-colors">
            <IconBrandYoutube :size="16" />
          </a>
        </div>
      </div>

      <div class="flex gap-16">
        <div>
          <div class="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-4">Plataforma</div>
          <ul class="space-y-2.5 text-sm text-gray-500">
            <li><RouterLink to="/cursos" class="hover:text-brand-teal transition-colors">Cursos</RouterLink></li>
            <li><RouterLink to="/aula"   class="hover:text-brand-teal transition-colors">Mi Aula</RouterLink></li>
            <li><RouterLink to="/auth"   class="hover:text-brand-teal transition-colors">Ingresar</RouterLink></li>
          </ul>
        </div>
        <div>
          <div class="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-4">Legal</div>
          <ul class="space-y-2.5 text-sm text-gray-500">
            <li><RouterLink to="/terminos" class="hover:text-brand-teal transition-colors">Términos</RouterLink></li>
            <li><RouterLink to="/privacidad" class="hover:text-brand-teal transition-colors">Privacidad</RouterLink></li>
          </ul>
        </div>
      </div>
    </div>

    <div class="border-t border-gray-50 py-4 flex flex-col sm:flex-row items-center justify-center gap-1.5 text-center text-xs text-gray-300">
      <span>© {{ new Date().getFullYear() }} eres·voz — todos los derechos reservados</span>
      <span class="hidden sm:inline text-gray-200">·</span>
      <span>
        Desarrollado por
        <a href="https://centratechnologiesdc.com/" target="_blank" rel="noopener"
           class="text-gray-400 hover:text-brand-teal transition-colors">Centra Technologies DC</a>
      </span>
    </div>
  </footer>
</template>
