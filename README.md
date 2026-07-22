# eres·voz — Tu Sensación Vocal

La primera plataforma latinoamericana de entrenamiento vocal con análisis de tono en tiempo real. Cursos en vivo con instructoras certificadas, práctica guiada con retroalimentación de pitch, y una tienda de materiales de estudio.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Vue 3 (Composition API) + TypeScript + Vite |
| Estado | Pinia |
| Estilos | Tailwind CSS |
| Backend | Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) |
| Pagos | Wompi (tarjeta, 3D Secure, cuotas propias, suscripciones) + PayPal (respaldo internacional) |
| Análisis de tono | [Pitchy](https://github.com/ianprime0509/pitchy) (autocorrelación en tiempo real vía Web Audio API) |

## Estructura del proyecto

```
src/
├── views/            # Páginas: home, cursos, tienda, aula, admin, checkout...
├── components/ui/     # Componentes reutilizables (tarjetas, formulario de tarjeta Wompi, etc.)
├── composables/       # useVocalAnalysis (pitch en vivo), useWompiCharge, useClassPresence...
├── stores/            # Pinia: auth, courses, materials, subscriptions, materialPurchases
├── lib/                # Cliente de Supabase
└── router/             # Rutas de la SPA

supabase/
└── functions/
    ├── wompi-charge/              # Crea transacciones y fuentes de pago en Wompi
    ├── wompi-webhook/              # Única fuente de verdad para confirmar pagos (verifica firma)
    ├── wompi-installments-cron/    # Cobro diario de cuotas de planes de pago propios
    ├── paypal-create-order/        # Crea la orden de PayPal (precio siempre desde price_usd en la BD)
    ├── paypal-capture-order/       # Captura la orden aprobada; puede marcar la compra completada
    ├── paypal-webhook/             # Respaldo idempotente del capture (verifica firma de PayPal)
    └── _shared/                    # Helpers compartidos (envío de correo, guardas de duplicado, etc.)
```

## Funcionalidades principales

- **Cursos en vivo** — inscripción, pago único o a cuotas, aula virtual con salas de sesión.
- **Análisis vocal en tiempo real** — detección de tono (pitch) desde el micrófono para práctica guiada.
- **Tienda de materiales** — compra y acceso a contenido digital (PDFs, guías) protegido por política de acceso ligada al estado del pago.
- **Pagos con Wompi** — tokenización de tarjeta directo desde el navegador, 3D Secure, suscripciones y planes de cuotas administrados por el propio backend.
- **Pagos con PayPal** — alternativa manual en el checkout para tarjetas/bancos que Wompi no soporta o clientes fuera de Colombia; requiere que el curso/material tenga un precio en USD configurado por un admin.
- **Panel de administración** — gestión de cursos, materiales y contenido de la plataforma.

## Desarrollo local

### Requisitos

- Node.js 18+
- Una cuenta de [Supabase](https://supabase.com), [Wompi](https://wompi.co) y [PayPal Developer](https://developer.paypal.com) (sandbox para pruebas)

### Instalación

```bash
npm install
cp .env.example .env
```

Completa `.env` con tus credenciales:

```bash
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
VITE_WOMPI_PUBLIC_KEY=pub_test_...
VITE_WOMPI_API_BASE=https://sandbox.wompi.co/v1
VITE_PAYPAL_CLIENT_ID=tu-client-id-de-paypal
```

### Comandos

```bash
npm run dev          # Servidor de desarrollo
npm run build        # Type-check + build de producción
npm run preview      # Preview del build de producción
npm run type-check   # Solo type-check (vue-tsc)
```

### Edge Functions

Las funciones en `supabase/functions/` corren en Deno y se despliegan con el CLI de Supabase:

```bash
supabase functions deploy <nombre-de-la-funcion> --project-ref <tu-project-ref>
```

Cada función lee sus propios secretos vía `Deno.env.get(...)` (llaves de Wompi, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, etc.) — configúralos como secrets del proyecto, nunca en el código ni en variables `VITE_*`.

## Seguridad

- Row Level Security (RLS) habilitado en todas las tablas de datos de usuario.
- Las llaves privadas de Wompi y el `service_role` de Supabase viven exclusivamente en las Edge Functions — nunca en el bundle del frontend.
- `wompi-webhook` es la única fuente de verdad para confirmar un pago: valida la firma del evento contra el secreto de eventos antes de tocar cualquier fila.
- `.env` y `dist/` están excluidos del control de versiones (ver `.gitignore`); usa `.env.example` como plantilla.

## Licencia

Privado — todos los derechos reservados.
