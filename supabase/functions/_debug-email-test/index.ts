// Función temporal de diagnóstico — protegida con el mismo CRON_SECRET para que no quede
// como endpoint público abierto. Llama a Resend y devuelve la respuesta cruda (status +
// cuerpo) para ver el error real sin necesitar la API key fuera de Supabase. Se puede borrar
// una vez resuelto el problema de envío.
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const FROM_EMAIL      = Deno.env.get('RESEND_FROM_EMAIL') ?? 'EresVoz <no-reply@eresvoz.online>'
const CRON_SECRET      = Deno.env.get('CRON_SECRET')!

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('Unauthorized', { status: 401 })
  }

  const url = new URL(req.url)
  const to = url.searchParams.get('to')
  if (!to) return new Response(JSON.stringify({ error: 'Falta ?to=' }), { status: 400 })

  const diagnostics = {
    hasApiKey: !!RESEND_API_KEY,
    apiKeyPrefix: RESEND_API_KEY ? RESEND_API_KEY.slice(0, 6) + '...' : null,
    fromEmail: FROM_EMAIL,
  }

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ diagnostics, error: 'RESEND_API_KEY no está configurado' }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    })
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to,
      subject: 'Prueba de diagnóstico — EresVoz',
      html: '<p>Si ves esto, Resend sí está enviando correctamente.</p>',
    }),
  })

  const resendBody = await res.text()

  return new Response(JSON.stringify({
    diagnostics,
    resendStatus: res.status,
    resendBody,
  }, null, 2), { status: 200, headers: { 'Content-Type': 'application/json' } })
})
