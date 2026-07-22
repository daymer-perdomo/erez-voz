/// <reference types="vite/client" />

// SDK de PayPal (script tag dinámico, ver PaypalButtonForm.vue) — solo tipamos lo que
// realmente usamos, no toda la superficie de su SDK.
interface Window {
  paypal?: {
    Buttons: (options: {
      style?: Record<string, string>
      createOrder: () => Promise<string>
      onApprove: (data: { orderID: string }) => Promise<void>
      onError?: (err: unknown) => void
      onCancel?: () => void
    }) => { render: (container: HTMLElement) => void; close?: () => void }
  }
}
