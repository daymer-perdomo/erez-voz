import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './assets/main.css'
import { supabase } from '@/lib/supabase'

const app   = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

async function bootstrap() {
  if (supabase) {
    // Restore session synchronously before router runs, so guards have auth state
    const { useAuthStore } = await import('@/stores/auth')
    const { data: { session } } = await supabase.auth.getSession()
    useAuthStore().setSession(session)

    // Keep listening for sign-in / sign-out events after bootstrap
    supabase.auth.onAuthStateChange((_event, newSession) => {
      useAuthStore().setSession(newSession)
    })
  }

  app.mount('#app')

  const splash = document.getElementById('app-splash')
  if (splash) {
    splash.style.opacity = '0'
    setTimeout(() => splash.remove(), 580)
  }
}

bootstrap()
