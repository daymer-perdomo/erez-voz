// Genera una tarjeta de marca descargable (formato Stories 1080x1920) para compartir en
// Instagram, que a diferencia de WhatsApp/Facebook/X no soporta vistas previas de link
// enriquecidas. Se compone en un <canvas> fuera de pantalla y se exporta como PNG.
const CARD_W = 1080
const CARD_H = 1920
const PAD = 80

const BRAND = {
  mint: '#9AE4D3',
  teal: '#5A7B74',
  salmon: '#CBA299',
  wine: '#6D293C',
  cream: '#F7F1EC',
  dark: '#0f0f0f',
}

export type ShareCardKind = 'course' | 'material' | 'clase'

export type ShareCardData = {
  kind: ShareCardKind
  title: string
  subtitle: string
  coverUrl?: string | null
}

const KIND_LABEL: Record<ShareCardKind, string> = {
  course: 'Curso',
  material: 'Material',
  clase: 'Clase personalizada',
}

async function ensureFontsLoaded() {
  if (!('fonts' in document)) return
  try {
    await Promise.all([
      document.fonts.load('800 90px Fraunces'),
      document.fonts.load('italic 800 90px Fraunces'),
      document.fonts.load('600 36px Inter'),
      document.fonts.load('500 30px Inter'),
    ])
  } catch {
    // Si las fuentes no cargan a tiempo el canvas usa el fallback del navegador — no es
    // crítico, la tarjeta se sigue viendo bien con una tipografía serif/sans genérica.
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload  = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawDecorativeBackground(ctx: CanvasRenderingContext2D) {
  const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H * 0.75)
  grad.addColorStop(0, BRAND.mint)
  grad.addColorStop(0.55, BRAND.teal)
  grad.addColorStop(1, BRAND.salmon)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, CARD_W, CARD_H * 0.75)

  // Onda decorativa, mismo motivo visual que el resto del sitio.
  ctx.beginPath()
  ctx.moveTo(0, CARD_H * 0.4)
  for (let x = 0; x <= CARD_W; x += 4) {
    const y = CARD_H * 0.4 + Math.sin(x * 0.006) * 60 + Math.sin(x * 0.014) * 24
    ctx.lineTo(x, y)
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 4
  ctx.stroke()
}

export function useShareCard() {
  async function generate(data: ShareCardData): Promise<Blob | null> {
    await ensureFontsLoaded()

    const canvas = document.createElement('canvas')
    canvas.width  = CARD_W
    canvas.height = CARD_H
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // ── Fondo: imagen de portada si existe y carga bien, si no un degradado de marca ──
    const imageAreaH = CARD_H * 0.72
    const cover = data.coverUrl ? await loadImage(data.coverUrl) : null

    if (cover) {
      const scale = Math.max(CARD_W / cover.width, imageAreaH / cover.height)
      const dw = cover.width * scale
      const dh = cover.height * scale
      ctx.drawImage(cover, (CARD_W - dw) / 2, (imageAreaH - dh) / 2, dw, dh)
    } else {
      drawDecorativeBackground(ctx)
    }

    // Degradado oscuro para legibilidad del texto sobre la imagen/fondo.
    const overlay = ctx.createLinearGradient(0, imageAreaH * 0.35, 0, imageAreaH)
    overlay.addColorStop(0, 'rgba(15,15,15,0)')
    overlay.addColorStop(1, 'rgba(15,15,15,0.75)')
    ctx.fillStyle = overlay
    ctx.fillRect(0, 0, CARD_W, imageAreaH)

    // ── Franja inferior sólida (marca + dominio) ──
    ctx.fillStyle = BRAND.dark
    ctx.fillRect(0, imageAreaH, CARD_W, CARD_H - imageAreaH)

    // ── Logo / marca arriba ──
    ctx.fillStyle = '#ffffff'
    ctx.font = 'italic 800 56px Fraunces, Georgia, serif'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('eres·voz', PAD, 130)

    // ── Badge de tipo ──
    const badgeText = KIND_LABEL[data.kind].toUpperCase()
    ctx.font = '600 26px Inter, sans-serif'
    const badgeW = ctx.measureText(badgeText).width + 48
    ctx.fillStyle = 'rgba(255,255,255,0.18)'
    ctx.beginPath()
    ctx.roundRect(PAD, 190, badgeW, 56, 28)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillText(badgeText, PAD + 24, 227)

    // ── Título (varias líneas si hace falta) ──
    ctx.font = '800 76px Fraunces, Georgia, serif'
    ctx.fillStyle = '#ffffff'
    const titleMaxWidth = CARD_W - PAD * 2
    const titleLines = wrapText(ctx, data.title, titleMaxWidth).slice(0, 4)
    let titleY = imageAreaH - 190
    for (const line of titleLines) {
      ctx.fillText(line, PAD, titleY)
      titleY += 86
    }

    // ── Subtítulo (precio / llamado a la acción) ──
    ctx.font = '600 40px Inter, sans-serif'
    ctx.fillStyle = BRAND.mint
    ctx.fillText(data.subtitle, PAD, titleY + 20)

    // ── Pie: dominio ──
    ctx.font = '500 32px Inter, sans-serif'
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.fillText('eresvoz.online', PAD, CARD_H - 90)

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'))
  }

  async function download(data: ShareCardData, filename = 'eres-voz.png') {
    const blob = await generate(data)
    if (!blob) return false
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    return true
  }

  return { generate, download }
}
