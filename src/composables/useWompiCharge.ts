import { ref, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { usePurchaseResolution, type PurchaseTable } from './usePurchaseResolution'

export type WompiChargeStatus =
  | 'idle' | 'tokenizing' | 'charging' | 'processing' | 'approved' | 'declined' | 'error'

type ItemType = 'course' | 'material' | 'custom_class'

export interface AcceptanceTokens {
  acceptanceToken: string
  acceptanceTokenPermalink: string
  personalAuthToken: string
  personalAuthPermalink: string
}

export interface CardFields {
  number: string
  cardHolder: string
  expMonth: string
  expYear: string
  cvc: string
  email: string
  // Cuotas propias de EresVoz (no las "meses sin intereses" del banco — a Wompi siempre se
  // le paga cada cargo de contado). 1 = pago único; >1 solo aplica a cursos.
  installmentPlan: number
}

export interface ThreeDsChallenge {
  currentStep: string
  currentStepStatus: string
  html: string
}

interface ChargeResponse {
  reference: string
  transactionId: string
  status: string
  threeDs: { currentStep: string; currentStepStatus: string; html: string | null } | null
  subscriptionId: string | null
  error?: string
}

const WOMPI_API_BASE = (import.meta.env.VITE_WOMPI_API_BASE as string | undefined) ?? 'https://sandbox.wompi.co/v1'

// Wompi 3D Secure es long-polling, no redirect: mientras el challenge está en curso, la
// transacción queda PENDING y hay que consultar GET /transactions/{id} (con la llave pública)
// hasta que el paso deje de estar en PENDING. Este polling solo decide cuándo dejar de mostrar
// el iframe — el estado final de la compra (aprobado/rechazado) siempre lo define wompi-webhook.
function decodeHtmlEntities(html: string): string {
  const textarea = document.createElement('textarea')
  textarea.innerHTML = html
  return textarea.value
}

function collectBrowserInfo() {
  // Wompi exige estos campos como string, aunque su naturaleza sea numérica.
  return {
    browser_color_depth:   String(window.screen.colorDepth),
    browser_screen_height: String(window.screen.height),
    browser_screen_width:  String(window.screen.width),
    browser_language:      navigator.language,
    browser_user_agent:    navigator.userAgent,
    browser_tz:            String(new Date().getTimezoneOffset()),
  }
}

export function useWompiCharge(type: ItemType) {
  const table: PurchaseTable = type === 'course' ? 'subscriptions' : type === 'material' ? 'material_purchases' : 'custom_classes'
  const successStatus        = type === 'course' ? 'active' : type === 'material' ? 'completed' : 'paid'

  const status      = ref<WompiChargeStatus>('idle')
  const error       = ref<string | null>(null)
  const threeDs     = ref<ThreeDsChallenge | null>(null)
  const acceptance  = ref<AcceptanceTokens | null>(null)
  let pollTimer: ReturnType<typeof setTimeout> | null = null

  const resolution = usePurchaseResolution(table, successStatus)
  watch(resolution.status, (value) => {
    if (value === 'approved' || value === 'declined') {
      status.value = value
      stopPolling()
    }
  })

  async function fetchAcceptanceTokens() {
    const publicKey = import.meta.env.VITE_WOMPI_PUBLIC_KEY as string | undefined
    if (!publicKey) { error.value = 'Falta configurar VITE_WOMPI_PUBLIC_KEY.'; return }
    try {
      const res  = await fetch(`${WOMPI_API_BASE}/merchants/${publicKey}`)
      const body = await res.json()
      if (!res.ok) throw new Error('No se pudo cargar la información de Wompi.')
      const data = body.data
      acceptance.value = {
        acceptanceToken:          data.presigned_acceptance.acceptance_token,
        acceptanceTokenPermalink: data.presigned_acceptance.permalink,
        personalAuthToken:        data.presigned_personal_data_auth.acceptance_token,
        personalAuthPermalink:    data.presigned_personal_data_auth.permalink,
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'No se pudo cargar la información de Wompi.'
    }
  }

  function stopPolling() {
    if (pollTimer !== null) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  // El objeto three_ds_auth NO siempre viene en la respuesta inmediata de wompi-charge —
  // Wompi tarda unos segundos en publicarlo. Por eso este polling arranca siempre que
  // quedamos en 'processing' (no solo cuando ya llegó threeDs en la respuesta inicial):
  // detecta la aparición del challenge, lo muestra, y luego detecta cuándo desaparece para
  // ocultar el iframe. Nunca decide el resultado final — eso siempre lo define wompi-webhook.
  function pollThreeDsChallenge(transactionId: string, attemptsLeft = 40) {
    const publicKey = import.meta.env.VITE_WOMPI_PUBLIC_KEY as string
    pollTimer = setTimeout(async () => {
      if (status.value !== 'processing' || attemptsLeft <= 0) return
      try {
        const res  = await fetch(`${WOMPI_API_BASE}/transactions/${transactionId}`, {
          headers: { Authorization: `Bearer ${publicKey}` },
        })
        const body = await res.json()
        const auth = body?.data?.payment_method?.extra?.three_ds_auth
        if (auth && auth.current_step_status === 'PENDING') {
          threeDs.value = {
            currentStep:       auth.current_step,
            currentStepStatus: auth.current_step_status,
            html:              decodeHtmlEntities(auth.three_ds_method_data),
          }
        } else if (threeDs.value) {
          threeDs.value = null // el challenge que mostrábamos ya se resolvió
        }
      } catch { /* seguimos intentando; el resultado real siempre llega por wompi-webhook */ }
      pollThreeDsChallenge(transactionId, attemptsLeft - 1)
    }, 2000)
  }

  async function extractFunctionError(fnError: unknown): Promise<string> {
    const context = (fnError as { context?: Response })?.context
    if (context) {
      try {
        const body = await context.clone().json()
        if (body?.error) return body.error
      } catch { /* el cuerpo no era JSON parseable, seguimos con el mensaje genérico */ }
    }
    return fnError instanceof Error ? fnError.message : 'No se pudo procesar el pago.'
  }

  async function charge(itemId: string, card: CardFields) {
    if (!supabase) { status.value = 'error'; error.value = 'Supabase no configurado'; return }
    if (!acceptance.value) { status.value = 'error'; error.value = 'Acepta los términos antes de pagar.'; return }

    status.value = 'tokenizing'
    error.value   = null
    threeDs.value = null

    try {
      const publicKey = import.meta.env.VITE_WOMPI_PUBLIC_KEY as string | undefined
      if (!publicKey) throw new Error('Falta configurar VITE_WOMPI_PUBLIC_KEY.')

      // Los tokens de aceptación son de un solo uso — se refrescan en cada intento de pago,
      // así un reintento tras un rechazo no falle por reutilizar uno ya consumido.
      await fetchAcceptanceTokens()
      if (!acceptance.value) throw new Error('No se pudo validar la aceptación de términos, intenta de nuevo.')

      const tokenRes = await fetch(`${WOMPI_API_BASE}/tokens/cards`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${publicKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          number:      card.number.replace(/\s+/g, ''),
          cvc:         card.cvc,
          exp_month:   card.expMonth,
          // Wompi espera el año de expiración en 2 dígitos (p.ej. "29"), no el año completo.
          exp_year:    card.expYear.slice(-2),
          card_holder: card.cardHolder,
        }),
      })
      const tokenBody = await tokenRes.json()
      if (!tokenRes.ok) {
        const message = tokenBody?.error?.messages
          ? Object.values(tokenBody.error.messages).flat().join(' ')
          : (tokenBody?.error?.reason ?? 'No se pudo validar la tarjeta.')
        throw new Error(message)
      }
      const cardToken = tokenBody.data.id as string

      status.value = 'charging'
      const { data, error: fnError } = await supabase.functions.invoke<ChargeResponse>('wompi-charge', {
        body: {
          type, itemId, cardToken,
          customerEmail:      card.email,
          customerName:       card.cardHolder,
          installmentPlan:    card.installmentPlan,
          acceptanceToken:    acceptance.value.acceptanceToken,
          acceptPersonalAuth: acceptance.value.personalAuthToken,
          browserInfo:        collectBrowserInfo(),
        },
      })
      if (fnError) throw new Error(await extractFunctionError(fnError))
      if (!data) throw new Error('No se pudo procesar el pago.')

      if (data.threeDs?.html) {
        threeDs.value = {
          currentStep:       data.threeDs.currentStep,
          currentStepStatus: data.threeDs.currentStepStatus,
          html:              decodeHtmlEntities(data.threeDs.html),
        }
      }

      status.value = 'processing'
      const filterColumn = data.subscriptionId ? 'id' : 'payment_reference'
      const filterValue  = data.subscriptionId ?? data.reference
      resolution.startWaiting(filterColumn, filterValue)
      // Arranca siempre, así el challenge no haya llegado todavía en la respuesta inicial.
      pollThreeDsChallenge(data.transactionId)
    } catch (e) {
      status.value = 'error'
      error.value  = e instanceof Error ? e.message : 'Error al procesar el pago.'
      resolution.stopAll()
      stopPolling()
    }
  }

  function reset() {
    resolution.stopAll()
    stopPolling()
    status.value  = 'idle'
    error.value   = null
    threeDs.value = null
  }

  return { status, error, threeDs, acceptance, fetchAcceptanceTokens, charge, reset }
}
