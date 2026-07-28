import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/lib/supabase'

export const useSiteSettingsStore = defineStore('siteSettings', () => {
  const whatsappNumber = ref('573183929212')
  const contactEmail   = ref('contacto@eresvoz.co')
  const instagramUrl   = ref<string | null>(null)
  const youtubeUrl     = ref<string | null>(null)
  const loaded         = ref(false)

  async function fetchSettings() {
    if (!supabase || loaded.value) return
    const { data } = await supabase.from('site_settings').select('*').limit(1).maybeSingle()
    if (data) {
      whatsappNumber.value = data.whatsapp_number
      contactEmail.value   = data.contact_email
      instagramUrl.value   = data.instagram_url
      youtubeUrl.value     = data.youtube_url
    }
    loaded.value = true
  }

  return { whatsappNumber, contactEmail, instagramUrl, youtubeUrl, loaded, fetchSettings }
})
