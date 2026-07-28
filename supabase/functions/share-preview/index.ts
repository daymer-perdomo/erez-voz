// Endpoint público (verify_jwt: false — lo visitan crawlers de WhatsApp/Facebook/X, no un
// usuario logueado). El sitio es un SPA estático (Render "static", sin servidor propio), así
// que toda ruta devuelve el mismo index.html con las mismas etiquetas Open Graph genéricas —
// esta función es el único lugar donde una URL puede llevar metadatos específicos de un curso
// o material. Los humanos que abren este link caen casi al instante en la página real del SPA
// (meta refresh + JS de respaldo); los crawlers leen las etiquetas antes de seguir ese salto.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL     = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const APP_URL          = Deno.env.get('APP_URL') ?? 'https://eresvoz.online'
const FALLBACK_IMAGE   = `${APP_URL}/assets/banner-eres.webp`

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s
}

function renderPreview(opts: { title: string; description: string; image: string; canonicalUrl: string }): string {
  const title       = escapeHtml(opts.title)
  const description = escapeHtml(truncate(opts.description, 160))
  const image       = escapeHtml(opts.image)
  const url         = escapeHtml(opts.canonicalUrl)
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta http-equiv="refresh" content="0;url=${url}" />
<title>${title}</title>
<meta name="description" content="${description}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:image" content="${image}" />
<meta property="og:url" content="${url}" />
<meta property="og:site_name" content="eres·voz" />
<meta property="og:locale" content="es_CO" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />
<meta name="twitter:image" content="${image}" />
<script>location.replace(${JSON.stringify(opts.canonicalUrl)});</script>
</head>
<body>
<p>Redirigiendo a <a href="${url}">${url}</a>…</p>
</body>
</html>`
}

Deno.serve(async (req: Request) => {
  const url  = new URL(req.url)
  const type = url.searchParams.get('type')
  const id   = url.searchParams.get('id')

  if ((type !== 'course' && type !== 'material') || !id) {
    return new Response('Not found', { status: 404 })
  }

  const admin        = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
  const table        = type === 'course' ? 'courses' : 'materials'
  const routeSegment = type === 'course' ? 'cursos' : 'tienda'

  const { data: item, error } = await admin
    .from(table)
    .select('id, title, description, cover_url')
    .eq('id', id)
    .eq('is_active', true)
    .single()

  if (error || !item) {
    return new Response('Not found', { status: 404 })
  }

  const html = renderPreview({
    title: item.title,
    description: item.description ?? 'Descubre más en eres·voz.',
    image: item.cover_url ?? FALLBACK_IMAGE,
    canonicalUrl: `${APP_URL}/${routeSegment}/${item.id}`,
  })

  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
})
