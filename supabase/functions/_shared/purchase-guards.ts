// Guardas de duplicado compartidas entre proveedores de pago (Wompi, PayPal, ...).
// Agnósticas de proveedor: no leen nada específico de Wompi ni de PayPal, solo el
// estado de la fila en subscriptions/material_purchases.
//
// Regla que debe seguir cualquier función que resuelva una de estas filas a un
// estado terminal (completed/active/declined/error): el UPDATE siempre debe llevar
// `.eq('status', 'pending')`, para que un evento que llega tarde (webhook duplicado,
// reintento) nunca revierta un estado ya resuelto. Ver wompi-webhook/index.ts.
import type { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const DUPLICATE_SUBSCRIPTION_MESSAGE = 'Ya tienes un pago activo o en proceso para este curso.'
export const DUPLICATE_MATERIAL_MESSAGE = 'Ya compraste este material.'

// Los únicos planes de cuotas que la UI ofrece (WompiCardForm.vue y PaypalButtonForm.vue) —
// compartido acá para que el backend nunca dependa solo de lo que el cliente decida enviar.
// Sin este techo, un installmentPlan arbitrariamente grande hace que baseCents (el total
// dividido entre las cuotas) caiga a centavos, y esa "cuota 1" insignificante es lo único que
// realmente se cobra antes de activar la suscripción de forma indefinida (expires_at: null) —
// un bypass completo del precio real fijado por el admin, no solo un problema de validación.
export const ALLOWED_INSTALLMENT_PLANS = [1, 3, 6] as const

export function assertValidInstallmentPlan(installmentPlanNum: number) {
  if (!ALLOWED_INSTALLMENT_PLANS.includes(installmentPlanNum as typeof ALLOWED_INSTALLMENT_PLANS[number])) {
    throw new Error('Plan de cuotas inválido')
  }
}

const PENDING_RETRY_WINDOW_MS = 15 * 60 * 1000 // una fila 'pending' más vieja que esto se considera abandonada

// Un mismo usuario no puede tener dos suscripciones activas o en proceso para el mismo
// curso a la vez — hay además un índice único parcial en la base (defensa contra la carrera
// de un doble clic simultáneo); esto solo da un mensaje amigable en el caso común.
export async function assertNoActiveOrPendingSubscription(admin: ReturnType<typeof createClient>, userId: string, courseId: string) {
  const { data: existing } = await admin
    .from('subscriptions')
    .select('id, status, created_at')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .in('status', ['active', 'pending'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!existing) return

  if (existing.status === 'active') throw new Error(DUPLICATE_SUBSCRIPTION_MESSAGE)

  const ageMs = Date.now() - new Date(existing.created_at).getTime()
  if (ageMs < PENDING_RETRY_WINDOW_MS) {
    throw new Error('Ya tienes un pago en proceso para este curso — espera unos minutos e intenta de nuevo.')
  }

  // El intento anterior parece abandonado (más de 15 minutos sin resolver, el webhook
  // nunca llegó) — lo cerramos para no dejarlo huérfano y permitir un intento nuevo.
  await admin.from('subscriptions').update({ status: 'error' }).eq('id', existing.id)
}

// Variante para PayPal: a diferencia de Wompi (donde 'pending' significa que ya se envió una
// transacción real a la pasarela, por eso vale la pena bloquear 15 minutos), un 'pending' de
// PayPal se crea con solo un click en el botón — antes de que el comprador apruebe nada en el
// popup. No hay ningún cobro en curso todavía, así que es seguro reemplazarlo de inmediato en
// vez de bloquear al usuario. Nunca se toca un 'pending' que sea de Wompi: ese sí puede tener
// un cobro real en camino, y borrarlo dejaría a wompi-webhook sin ninguna fila que actualizar
// si esa transacción se aprueba más tarde.
export async function reserveCourseForPaypal(admin: ReturnType<typeof createClient>, userId: string, courseId: string) {
  const { data: existing } = await admin
    .from('subscriptions')
    .select('id, status, payment_provider')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .in('status', ['active', 'pending'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!existing) return
  if (existing.status === 'active') throw new Error(DUPLICATE_SUBSCRIPTION_MESSAGE)

  if (existing.payment_provider !== 'paypal') {
    throw new Error('Ya tienes un pago en proceso para este curso — espera unos minutos e intenta de nuevo.')
  }

  await admin.from('subscriptions').delete().eq('id', existing.id)
}

// Un material con status 'completed' no debe poder revertirse a 'pending' por un reintento
// de cobro — el upsert de quien llame esta guarda sobrescribiría el status y el acceso al
// archivo (ligado a status='completed' vía owns_material()/RLS) se revocaría de inmediato.
export async function assertMaterialNotAlreadyOwned(admin: ReturnType<typeof createClient>, userId: string, materialId: string) {
  const { data: existing } = await admin
    .from('material_purchases')
    .select('status')
    .eq('user_id', userId)
    .eq('material_id', materialId)
    .maybeSingle()

  if (existing?.status === 'completed') throw new Error(DUPLICATE_MATERIAL_MESSAGE)
}

// Una clase personalizada la crea un admin para UN estudiante específico (a diferencia de
// cursos/materiales, que cualquier usuario autenticado puede decidir comprar) — por eso acá
// no hace falta "reservar" nada contra una carrera de doble clic: solo confirmar que quien
// paga es realmente el estudiante asignado y que la clase sigue siendo pagable.
//
// A diferencia de subscriptions/material_purchases (donde cada intento de pago puede vivir
// en una fila nueva), una clase personalizada es UN solo link/fila reutilizable — por eso
// 'declined'/'error' (un intento anterior rechazado) siguen siendo pagables con el mismo
// link, no solo 'pending'. Únicamente 'paid'/'cancelled' bloquean un nuevo intento.
export const CUSTOM_CLASS_PURCHASABLE_STATUSES = ['pending', 'declined', 'error'] as const

export async function assertCustomClassPurchasable(admin: ReturnType<typeof createClient>, userId: string, customClassId: string) {
  const { data: existing } = await admin
    .from('custom_classes')
    .select('student_id, status')
    .eq('id', customClassId)
    .maybeSingle()

  if (!existing) throw new Error('Clase no encontrada')
  if (existing.student_id !== userId) throw new Error('Esta clase no está asignada a tu cuenta')
  if (!(CUSTOM_CLASS_PURCHASABLE_STATUSES as readonly string[]).includes(existing.status)) {
    throw new Error('Esta clase ya fue pagada o cancelada')
  }
}
