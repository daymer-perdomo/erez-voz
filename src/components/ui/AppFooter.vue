<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { IconBrandWhatsapp, IconMail, IconArrowRight } from '@tabler/icons-vue'

const email = ref('')
const subscribed = ref(false)

function subscribe() {
  if (!email.value) return
  subscribed.value = true
  email.value = ''
}
</script>

<template>
  <footer class="bg-white border-t border-gray-100">

    <!-- Newsletter strip -->
    <div class="bg-gradient-to-r from-emerald-50 to-teal-50/60 border-b border-gray-100">
      <div class="max-w-6xl mx-auto px-6 py-12 flex flex-col md:flex-row items-center
                  justify-between gap-8">
        <div>
          <h3 class="font-display text-2xl font-light text-gray-900 mb-1">
            Únete a nuestro <em class="text-brand-teal">newsletter</em>
          </h3>
          <p class="text-sm text-gray-400">Novedades, técnicas y contenido exclusivo para tu voz.</p>
        </div>

        <div class="w-full md:w-auto">
          <div v-if="!subscribed" class="flex gap-2">
            <div class="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-2.5
                        bg-white focus-within:border-brand-mint transition-colors w-full md:w-72">
              <IconMail :size="16" class="text-gray-300 flex-shrink-0" />
              <input v-model="email" type="email" placeholder="Ingresa tu correo electrónico"
                     class="flex-1 text-sm outline-none bg-transparent placeholder-gray-300"
                     @keyup.enter="subscribe" />
            </div>
            <button @click="subscribe" class="btn-primary flex-shrink-0">
              <IconArrowRight :size="16" />
            </button>
          </div>
          <div v-else class="text-sm text-brand-teal font-medium flex items-center gap-2">
            <span class="w-5 h-5 rounded-full bg-brand-mint/30 flex items-center justify-center text-xs">✓</span>
            ¡Gracias por suscribirte!
          </div>
        </div>
      </div>
    </div>

    <!-- Main footer -->
    <div class="max-w-6xl mx-auto px-6 py-12 flex flex-col md:flex-row items-start
                justify-between gap-10">
      <div class="max-w-xs">
        <div class="font-display text-2xl font-semibold text-gray-900 mb-3">
          eres<span class="text-brand-mint">·</span>voz
        </div>
        <p class="text-sm text-gray-400 leading-relaxed mb-5">
          Cursos vocales en vivo con análisis de tono en tiempo real. Tu voz, perfeccionada.
        </p>
        <div class="flex flex-col gap-2">
          <a href="https://wa.me/573183929212" target="_blank" rel="noopener"
             class="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-brand-teal transition-colors">
            <IconBrandWhatsapp :size="16" class="text-green-500" />
            3183929212
          </a>
          <a href="mailto:contacto@eresvoz.co"
             class="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-brand-teal transition-colors">
            <IconMail :size="16" class="text-brand-mint" />
            Contáctanos para mayor información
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
            <li><a href="#" class="hover:text-brand-teal transition-colors">Términos</a></li>
            <li><a href="#" class="hover:text-brand-teal transition-colors">Privacidad</a></li>
          </ul>
        </div>
      </div>
    </div>

    <div class="border-t border-gray-50 py-4 text-center text-xs text-gray-300">
      © {{ new Date().getFullYear() }} eres·voz — todos los derechos reservados
    </div>
  </footer>
</template>
