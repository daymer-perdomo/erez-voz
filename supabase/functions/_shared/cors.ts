// CORS restringido a los orígenes reales de la app, en vez de '*'. Antes, cualquier sitio
// podía leer la respuesta de estos endpoints (aunque no pudiera forjar el Authorization —
// la sesión vive en localStorage, no en cookies, así que el CSRF clásico no aplicaba — esto
// era pura defensa en profundidad, pero sin costo real no había razón para dejarlo abierto).
// Incluye localhost con cualquier puerto para no romper `npm run dev`.
const PROD_ORIGIN = Deno.env.get('APP_URL') ?? 'https://eresvoz.online'

function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false
  if (origin === PROD_ORIGIN) return true
  if (origin === PROD_ORIGIN.replace('https://', 'https://www.')) return true
  if (/^https?:\/\/localhost(:\d+)?$/.test(origin)) return true
  return false
}

export function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get('origin')
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin(origin) ? origin : PROD_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  }
}
