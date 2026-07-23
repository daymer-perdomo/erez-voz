// Plantillas de correo con el estilo gráfico de EresVoz — compartidas por wompi-webhook y
// wompi-installments-cron. Los correos HTML no pueden depender de Tailwind ni de fuentes
// externas de forma confiable (muchos clientes de correo las bloquean), así que todo va con
// estilos inline y fuentes de respaldo (Georgia para los títulos, aproximando Fraunces;
// Arial para el cuerpo, aproximando Inter) — misma paleta de marca (#9AE4D3 / #5A7B74).
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const FROM_EMAIL     = Deno.env.get('RESEND_FROM_EMAIL') ?? 'EresVoz <no-reply@eresvoz.online>'
const APP_URL         = Deno.env.get('APP_URL') ?? 'https://eresvoz.online'

const BRAND = { mint: '#9AE4D3', teal: '#5A7B74', dark: '#0f0f0f' }

export async function sendEmail(to: string | null | undefined, subject: string, html: string) {
  if (!to) { console.error('Sin email de destino, no se envió:', subject); return }
  if (!RESEND_API_KEY) { console.error('RESEND_API_KEY no configurado, no se envió el correo a', to); return }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM_EMAIL, to, subject, html }),
    })
    if (!res.ok) console.error('Resend respondió con error:', await res.text())
  } catch (e) {
    console.error('Error enviando correo', e)
  }
}

function layout(bodyHtml: string, preheader: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0; padding:0; background-color:#f7f7f5; font-family: Arial, Helvetica, sans-serif;">
  <span style="display:none; font-size:1px; color:#f7f7f5; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden;">${preheader}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7f7f5; padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:520px; background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 2px 16px rgba(0,0,0,0.06);">
        <tr>
          <td style="padding:28px 40px; text-align:center; border-bottom:1px solid #f0f0ee;">
            <img src="${APP_URL}/assets/logo.svg" alt="eres·voz" height="26" style="height:26px; width:auto;" />
          </td>
        </tr>
        <tr><td style="padding:32px 40px;">${bodyHtml}</td></tr>
        <tr>
          <td style="padding:20px 40px 32px; text-align:center; border-top:1px solid #f0f0ee;">
            <p style="margin:0; font-size:12px; color:#9a9a95; font-family: Arial, Helvetica, sans-serif; line-height:1.5;">
              eres·voz — Tu Sensación Vocal<br/>Este es un mensaje automático, por favor no respondas a este correo.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

const badge = (text: string, color = BRAND.teal, bg = '#eafaf4') =>
  `<span style="display:inline-block; background-color:${bg}; color:${color}; font-size:11px; font-weight:600; letter-spacing:1px; text-transform:uppercase; padding:4px 12px; border-radius:999px;">${text}</span>`

const heading = (text: string) =>
  `<h1 style="margin:16px 0 16px; font-family: Georgia, 'Times New Roman', serif; font-weight:400; font-size:24px; color:${BRAND.dark}; letter-spacing:-0.3px;">${text}</h1>`

const paragraph = (text: string) =>
  `<p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#44443f;">${text}</p>`

const button = (text: string, href: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px;"><tr><td style="border-radius:12px; background-color:${BRAND.dark};">
    <a href="${href}" style="display:inline-block; padding:12px 28px; font-size:14px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:12px;">${text}</a>
  </td></tr></table>`

function infoCard(rows: Array<{ label: string; value: string }>): string {
  const rowsHtml = rows.map(r => `
    <tr>
      <td style="padding:8px 0; font-size:13px; color:#8a8a85; border-bottom:1px solid #f4f4f2;">${r.label}</td>
      <td style="padding:8px 0; font-size:13px; color:${BRAND.dark}; font-weight:600; text-align:right; border-bottom:1px solid #f4f4f2;">${r.value}</td>
    </tr>`).join('')
  return `<table role="presentation" width="100%" style="background-color:#faf9f7; border-radius:12px; padding:4px 20px; margin:0 0 20px;">${rowsHtml}</table>`
}

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
}
function fmtTime(t: string): string {
  const [h, m] = t.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })
}
function fmtCOP(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString('es-CO')}`
}

// ── Confirmación de pago (cursos, materiales y clases personalizadas, contado o cuotas) ────
export function paymentConfirmationEmail(opts: {
  studentName: string
  itemTitle: string
  amountCents: number
  currency: string
  kind: 'course' | 'material' | 'custom_class'
  installment?: { number: number; total: number; nextDueDate: string | null }
  meetLink?: string | null
}): { subject: string; html: string } {
  const amount = `${fmtCOP(opts.amountCents)} ${opts.currency}`
  const inst = opts.installment

  const subject = inst
    ? `Pago de tu cuota ${inst.number}/${inst.total} confirmado — ${opts.itemTitle}`
    : `Pago confirmado — ${opts.itemTitle}`

  const intro = inst
    ? `Confirmamos el pago de la cuota <strong>${inst.number} de ${inst.total}</strong> de tu curso.`
    : opts.kind === 'course'
      ? 'Confirmamos tu pago — ya tienes acceso completo a tu curso.'
      : opts.kind === 'material'
        ? 'Confirmamos tu pago — ya puedes descargar tu material.'
        : 'Confirmamos tu pago — tu clase personalizada ya está confirmada.'

  const itemLabel = opts.kind === 'course' ? 'Curso' : opts.kind === 'material' ? 'Material' : 'Clase'
  const rows = [
    { label: itemLabel, value: opts.itemTitle },
    { label: 'Monto', value: amount },
  ]
  if (inst?.nextDueDate) rows.push({ label: 'Próxima cuota', value: fmtDate(inst.nextDueDate) })

  const ctaLabel = opts.kind === 'course' ? 'Ir a mi aula' : opts.kind === 'material' ? 'Ir a la tienda' : 'Unirme a la clase'
  const ctaHref = opts.kind === 'custom_class' ? (opts.meetLink ?? `${APP_URL}/aula`) : `${APP_URL}/${opts.kind === 'course' ? 'aula' : 'tienda'}`

  const body = `
    ${badge('Pago aprobado')}
    ${heading('¡Gracias por tu pago!')}
    ${paragraph(`Hola ${opts.studentName},`)}
    ${paragraph(intro)}
    ${infoCard(rows)}
    ${(opts.kind !== 'custom_class' || opts.meetLink) ? button(ctaLabel, ctaHref) : ''}
  `
  return { subject, html: layout(body, subject) }
}

// ── Invitación a pagar una clase personalizada (link de checkout dedicado) ─────────────────
export function customClassInviteEmail(opts: {
  studentName: string
  title: string
  priceLabel: string
  schedules: Array<{ class_date: string; start_time: string; end_time: string }>
  checkoutUrl: string
}): { subject: string; html: string } {
  const subject = `Tu clase personalizada "${opts.title}" está lista para pagar`

  const sortedSchedules = [...opts.schedules].sort((a, b) => a.class_date.localeCompare(b.class_date))
  const scheduleRows = sortedSchedules.map(s => `
    <tr>
      <td style="padding:10px 0; border-bottom:1px solid #f4f4f2; font-size:13px; color:${BRAND.dark}; text-transform:capitalize;">${fmtDate(s.class_date)}</td>
      <td style="padding:10px 0; border-bottom:1px solid #f4f4f2; font-size:13px; color:#8a8a85; text-align:right; white-space:nowrap;">
        ${fmtTime(s.start_time)} – ${fmtTime(s.end_time)}
      </td>
    </tr>`).join('')
  const scheduleBlock = sortedSchedules.length > 0
    ? `<table role="presentation" width="100%" style="margin:0 0 20px;">${scheduleRows}</table>`
    : ''

  const body = `
    ${badge('Clase personalizada', BRAND.dark, '#f4f4f2')}
    ${heading('Tienes una clase reservada')}
    ${paragraph(`Hola ${opts.studentName}, te programamos una clase personalizada — para confirmar tu cupo, completa el pago.`)}
    ${infoCard([
      { label: 'Clase', value: opts.title },
      { label: 'Valor', value: opts.priceLabel },
    ])}
    ${scheduleBlock}
    ${button('Pagar ahora', opts.checkoutUrl)}
  `
  return { subject, html: layout(body, subject) }
}

// ── Bienvenida + horario, al activarse una suscripción a curso ─────────────
export function welcomeScheduleEmail(opts: {
  studentName: string
  courseTitle: string
  schedules: Array<{ class_date: string; start_time: string; end_time: string | null }>
}): { subject: string; html: string } {
  const subject = `¡Bienvenida a ${opts.courseTitle}! Aquí está tu horario`

  const rows = [...opts.schedules]
    .sort((a, b) => a.class_date.localeCompare(b.class_date))
    .map(s => `
      <tr>
        <td style="padding:10px 0; border-bottom:1px solid #f4f4f2; font-size:13px; color:${BRAND.dark}; text-transform:capitalize;">${fmtDate(s.class_date)}</td>
        <td style="padding:10px 0; border-bottom:1px solid #f4f4f2; font-size:13px; color:#8a8a85; text-align:right; white-space:nowrap;">
          ${fmtTime(s.start_time)}${s.end_time ? ' – ' + fmtTime(s.end_time) : ''}
        </td>
      </tr>`).join('')

  const scheduleBlock = opts.schedules.length > 0
    ? `<table role="presentation" width="100%" style="margin:0 0 20px;">${rows}</table>`
    : paragraph('Muy pronto confirmaremos las fechas de tus clases.')

  const body = `
    ${badge('Bienvenida', BRAND.dark, '#f4f4f2')}
    ${heading(`¡Bienvenida a ${opts.courseTitle}!`)}
    ${paragraph(`Hola ${opts.studentName}, tu cupo ya está confirmado. Este es el calendario de tus clases:`)}
    ${scheduleBlock}
    ${paragraph('Te esperamos — cualquier cambio de horario te lo avisaremos por aquí mismo.')}
    ${button('Ver mi horario', `${APP_URL}/aula`)}
  `
  return { subject, html: layout(body, subject) }
}

// ── Avisos del ciclo de cuotas (fallos y vencimiento) ───────────────────────
export function firstInstallmentFailedEmail(opts: { studentName: string; courseTitle: string }): { subject: string; html: string } {
  const subject = 'No pudimos procesar tu primer pago'
  const body = `
    ${badge('Pago rechazado', '#dc2626', '#fef2f2')}
    ${heading('Tu primer pago no fue aprobado')}
    ${paragraph(`Hola ${opts.studentName},`)}
    ${paragraph(`Tu primer pago para <strong>${opts.courseTitle}</strong> no fue aprobado, así que la suscripción no se activó. Puedes intentarlo de nuevo cuando quieras desde la plataforma.`)}
    ${button('Intentar de nuevo', `${APP_URL}/cursos`)}
  `
  return { subject, html: layout(body, subject) }
}

export function installmentFailedEmail(opts: { studentName: string; courseTitle: string; installmentNumber: number }): { subject: string; html: string } {
  const subject = `No pudimos cobrar tu cuota ${opts.installmentNumber}`
  const body = `
    ${badge('Reintentaremos mañana', '#d97706', '#fffbeb')}
    ${heading(`No pudimos cobrar tu cuota ${opts.installmentNumber}`)}
    ${paragraph(`Hola ${opts.studentName},`)}
    ${paragraph(`Intentaremos cobrar de nuevo mañana la cuota ${opts.installmentNumber} de <strong>${opts.courseTitle}</strong>. Si el problema persiste, revisa que tu tarjeta tenga fondos o esté vigente.`)}
    ${button('Ver mis pagos', `${APP_URL}/aula`)}
  `
  return { subject, html: layout(body, subject) }
}

export function planDefaultedEmail(opts: { studentName: string; courseTitle: string; installmentNumber: number; maxAttempts: number }): { subject: string; html: string } {
  const subject = 'Tu acceso fue restringido por falta de pago'
  const body = `
    ${badge('Acceso restringido', '#dc2626', '#fef2f2')}
    ${heading('Tu acceso fue restringido')}
    ${paragraph(`Hola ${opts.studentName},`)}
    ${paragraph(`Después de ${opts.maxAttempts} intentos no pudimos cobrar tu cuota ${opts.installmentNumber} de <strong>${opts.courseTitle}</strong>. Tu acceso quedó restringido hasta que regularices el pago — contáctanos para retomarlo.`)}
  `
  return { subject, html: layout(body, subject) }
}
