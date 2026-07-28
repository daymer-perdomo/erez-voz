import { ref } from 'vue'

export type ShareTarget = { url: string; title: string; text: string }

export function useShare() {
  const fallbackOpen = ref(false)
  const copied       = ref(false)

  async function share(target: ShareTarget) {
    if (navigator.share) {
      try {
        await navigator.share({ title: target.title, text: target.text, url: target.url })
        return
      } catch {
        // El usuario canceló el share sheet nativo, o el navegador lo rechazó — no hay
        // nada que reportar, simplemente no abrimos el menú de respaldo en ese caso.
        return
      }
    }
    fallbackOpen.value = true
  }

  function closeFallback() {
    fallbackOpen.value = false
  }

  function whatsappLink(target: ShareTarget) {
    return `https://wa.me/?text=${encodeURIComponent(`${target.text} ${target.url}`)}`
  }

  function facebookLink(target: ShareTarget) {
    return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(target.url)}`
  }

  function xLink(target: ShareTarget) {
    return `https://twitter.com/intent/tweet?url=${encodeURIComponent(target.url)}&text=${encodeURIComponent(target.text)}`
  }

  async function copyLink(target: ShareTarget) {
    await navigator.clipboard.writeText(target.url)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  }

  return { fallbackOpen, copied, share, closeFallback, whatsappLink, facebookLink, xLink, copyLink }
}
