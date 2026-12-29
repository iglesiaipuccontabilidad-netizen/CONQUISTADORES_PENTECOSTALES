import apiClient from '@/utils/api-client'

export const hayPush = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** La llave pública viene en base64url y el navegador la pide en bytes. */
function enBytes(base64url: string) {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

/** El service worker solo se registra en la versión publicada: no se espera para siempre. */
function trabajador() {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, fallar) => setTimeout(() => fallar(new Error('sin service worker')), 5000)),
  ])
}

export async function suscripcionActual() {
  return (await trabajador()).pushManager.getSubscription()
}

export async function suscribir() {
  const registro = await trabajador()
  let suscripcion = await registro.pushManager.getSubscription()
  if (!suscripcion) {
    const { data } = await apiClient.get<{ clave_publica: string }>('/notificaciones')
    suscripcion = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: enBytes(data.clave_publica) })
  }
  await apiClient.post('/notificaciones', suscripcion.toJSON())
}

export async function desuscribir() {
  const suscripcion = await suscripcionActual()
  if (!suscripcion) return
  await apiClient.delete('/notificaciones', { data: { endpoint: suscripcion.endpoint } })
  await suscripcion.unsubscribe()
}
