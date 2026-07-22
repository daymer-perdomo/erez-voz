// Helper compartido entre paypal-create-order, paypal-capture-order, paypal-webhook y la
// rama PayPal de wompi-installments-cron: obtiene el token OAuth2 (Client Credentials) y hace
// la llamada autenticada a la API REST de PayPal.
const PAYPAL_CLIENT_ID     = Deno.env.get('PAYPAL_CLIENT_ID')!
const PAYPAL_CLIENT_SECRET = Deno.env.get('PAYPAL_CLIENT_SECRET')!
export const PAYPAL_API_BASE = Deno.env.get('PAYPAL_API_BASE') ?? 'https://api-m.sandbox.paypal.com'

// Cacheado a nivel de módulo: sobrevive entre invocaciones mientras la instancia de la Edge
// Function siga "caliente", y dentro de una misma invocación evita pedir un token por cada
// cuota que cobra wompi-installments-cron en su loop. La duración real (`expires_in`) viene en
// la respuesta de PayPal — nunca asumida fija — con un margen de 60s antes del vencimiento
// real para no arriesgar usarlo justo cuando expira a mitad de la siguiente llamada.
let cachedToken: { token: string; expiresAt: number } | null = null

async function fetchAccessToken(): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization:  `Basic ${btoa(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  const body = await res.json()
  if (!res.ok) throw new Error(body?.error_description ?? 'No se pudo autenticar con PayPal')
  return { token: body.access_token as string, expiresAt: Date.now() + (Number(body.expires_in) - 60) * 1000 }
}

async function getAccessToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token
  }
  cachedToken = await fetchAccessToken()
  return cachedToken.token
}

function isAuthFailure(status: number, json: any): boolean {
  return status === 401 || json?.error === 'invalid_token' || json?.name === 'AUTHENTICATION_FAILURE'
}

// `idempotencyKey` -> header PayPal-Request-Id: si esta misma operación de negocio (no cada
// request HTTP, sino cada intento real de crear/capturar UNA orden) se reintenta con el mismo
// valor, PayPal devuelve el resultado de la solicitud original en vez de duplicar la operación
// (una orden o una captura de más). Debe ser estable frente a reintentos de la misma operación
// (ej. `create-${reference}` / `capture-${orderId}`), nunca un valor nuevo por cada llamada.
export async function paypalRequest(
  path: string, method: 'GET' | 'POST', body?: Record<string, unknown>, idempotencyKey?: string,
) {
  async function attempt(token: string) {
    const res = await fetch(`${PAYPAL_API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'PayPal-Request-Id': idempotencyKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    const json = await res.json()
    return { ok: res.ok, status: res.status, json }
  }

  let { ok, status, json } = await attempt(await getAccessToken())

  // El token cacheado puede haber quedado inválido antes de tiempo (revocado, reloj
  // desincronizado) — un solo reintento con un token forzosamente fresco cubre ese caso sin
  // reintentar en bucle.
  if (!ok && isAuthFailure(status, json)) {
    ;({ ok, status, json } = await attempt(await getAccessToken(true)))
  }

  if (!ok) {
    const message = Array.isArray(json?.details)
      ? json.details.map((d: { description?: string }) => d.description).filter(Boolean).join(' ')
      : (json?.message ?? 'PayPal rechazó la solicitud')
    throw new Error(message || 'PayPal rechazó la solicitud')
  }
  return json
}
