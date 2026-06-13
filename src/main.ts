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

// Fires once on load with the current session (restores on reload),
// then on every sign-in / sign-out event.
if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    import('@/stores/auth').then(({ useAuthStore }) => {
      useAuthStore().setSession(session)
    })
  })
}

app.mount('#app')
