export type OptimizeOptions = {
  maxWidth:  number
  maxHeight: number
  quality?:  number  // 0–1, default 0.85
}

/**
 * Redimensiona y convierte una imagen a WebP usando Canvas API.
 * No requiere dependencias externas. Si el browser no soporta WebP
 * (Safari < 14) cae automáticamente a JPEG.
 */
export async function optimizeImage(file: File, opts: OptimizeOptions): Promise<File> {
  const { maxWidth, maxHeight, quality = 0.85 } = opts

  return new Promise((resolve, reject) => {
    const img       = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)

      // Escala proporcional solo si supera los límites
      let { width, height } = img
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height)
        width  = Math.round(width  * ratio)
        height = Math.round(height * ratio)
      }

      const canvas = document.createElement('canvas')
      canvas.width  = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('Canvas no disponible')); return }

      ctx.drawImage(img, 0, 0, width, height)

      const baseName = file.name.replace(/\.[^.]+$/, '')

      // Intenta WebP; si el browser lo soporta el MIME del blob será image/webp
      canvas.toBlob(blob => {
        if (!blob) { reject(new Error('Error generando imagen optimizada')); return }

        const isWebP = blob.type === 'image/webp'
        const ext    = isWebP ? 'webp' : 'jpg'
        const mime   = isWebP ? 'image/webp' : 'image/jpeg'

        resolve(new File([blob], `${baseName}.${ext}`, { type: mime }))
      }, 'image/webp', quality)
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo cargar la imagen'))
    }

    img.src = objectUrl
  })
}
