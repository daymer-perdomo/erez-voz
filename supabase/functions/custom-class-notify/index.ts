// Se llama desde AdminView justo después de crear una clase personalizada (o al reenviar el
// correo mientras siga sin pagarse) — vive en una Edge Function y no en el cliente porque
// enviar el correo requiere RESEND_API_KEY, un secreto de servidor. Solo un admin puede
// invocarla: se verifica su rol acá con la service-role key, en defensa en profundidad,
// aunque RLS ya restrinja quién puede haber creado la fila en custom_classes.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail, customClassInviteEmail } from '../_shared/email.ts'
import { corsHeadersFor } from '../_shared/cors.ts'

const SUPABASE_URL     = Deno.env.get('SUPABASE_URL')!
const ANON_KEY         = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const APP_URL          = Deno.env.get('APP_URL') ?? 'https://eresvoz.online'

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No autenticado')

    const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await callerClient.auth.getUser()
    if (authError || !user) throw new Error('No autenticado')

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

    const { data: callerProfile } = await admin.from('profiles').select('role').eq('id', user.id).single()
    if (callerProfile?.role !== 'admin') throw new Error('Solo un admin puede enviar esta invitación')

    const { customClassId } = await req.json()
    if (!customClassId || typeof customClassId !== 'string') throw new Error('customClassId inválido')

    const { data: customClass, error: ccError } = await admin
      .from('custom_classes')
      .select(`id, title, price, price_usd, currency, status,
        student:profiles!custom_classes_student_id_fkey(full_name, email),
        custom_class_schedules(class_date, start_time, end_time)`)
      .eq('id', customClassId)
      .single()
    if (ccError || !customClass) throw new Error('Clase no encontrada')
    if (customClass.status !== 'pending') throw new Error('Esta clase ya fue pagada o cancelada')

    const student = customClass.student as unknown as { full_name: string | null; email: string | null } | null
    if (!student?.email) throw new Error('El estudiante asignado no tiene un email configurado')

    const priceLabel = customClass.price_usd != null
      ? `$${Number(customClass.price).toLocaleString('es-CO')} ${customClass.currency} / $${Number(customClass.price_usd).toFixed(2)} USD`
      : `$${Number(customClass.price).toLocaleString('es-CO')} ${customClass.currency}`

    const checkoutUrl = `${APP_URL}/checkout-clase/${customClass.id}`
    const { subject, html } = customClassInviteEmail({
      studentName: student.full_name ?? 'hola',
      title: customClass.title,
      priceLabel,
      schedules: customClass.custom_class_schedules ?? [],
      checkoutUrl,
    })
    await sendEmail(student.email, subject, html)

    return new Response(JSON.stringify({ ok: true, checkoutUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error inesperado'
    return new Response(JSON.stringify({ error: message }), { status: 400, headers: corsHeaders })
  }
})
