import webpush from 'web-push'
import type { ClienteServidor } from './api-servidor'

const ASUNTO = 'https://conquistadores-pentecostales-3ra.vercel.app'
const HORAS_VIGENTE = 12

export type Suscripcion = { endpoint: string; p256dh: string; auth: string; usuario_id: string }
export type Mensaje = { titulo: string; cuerpo: string; url: string }

export async function leerConfig(supabase: ClienteServidor): Promise<Record<string, string>> {
  const { data, error } = await supabase.from('notificaciones_config').select('clave, valor')
  if (error) throw error
  return Object.fromEntries(data.map((f) => [f.clave, f.valor]))
}

async function enviarUna(s: Suscripcion, mensaje: Mensaje, config: Record<string, string>) {
  // Solo para las pruebas: en vez de enviar, se entrega a un servidor local
  if (process.env.PUSH_SALIDA) {
    const r = await fetch(process.env.PUSH_SALIDA, { method: 'POST', body: JSON.stringify({ endpoint: s.endpoint, aviso: mensaje }) })
    if (!r.ok) throw Object.assign(new Error('fallo de prueba'), { statusCode: r.status })
    return
  }
  await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(mensaje), {
    vapidDetails: { subject: ASUNTO, publicKey: config.vapid_publica, privateKey: config.vapid_privada },
    TTL: HORAS_VIGENTE * 3600,
    timeout: 8000,
  })
}

/** Envía cada mensaje y borra las suscripciones que el navegador ya no acepta. */
export async function enviarAvisos(supabase: ClienteServidor, envios: { suscripcion: Suscripcion; mensaje: Mensaje }[], config: Record<string, string>) {
  const vencidas: string[] = []
  const resultados = await Promise.all(envios.map(async ({ suscripcion, mensaje }) => {
    try {
      await enviarUna(suscripcion, mensaje, config)
      return true
    } catch (error) {
      const estado = (error as { statusCode?: number }).statusCode
      if (estado === 404 || estado === 410) vencidas.push(suscripcion.endpoint)
      else console.error('No se pudo enviar una notificación:', estado ?? error)
      return false
    }
  }))
  if (vencidas.length) {
    const { error } = await supabase.from('push_suscripciones').delete().in('endpoint', vencidas)
    if (error) console.error('No se borraron las suscripciones vencidas:', error)
  }
  return { enviados: resultados.filter(Boolean).length, fallidos: resultados.filter((r) => !r).length }
}

/** El mismo mensaje a todos los dispositivos de los administradores activos. */
export async function avisarAdministradores(supabase: ClienteServidor, mensaje: Mensaje) {
  const admins = await supabase.from('users').select('id').eq('rol', 'admin').eq('estado', 'activo')
  if (admins.error) throw admins.error
  const subs = await supabase.from('push_suscripciones').select('endpoint, p256dh, auth, usuario_id').in('usuario_id', admins.data.map((u) => u.id))
  if (subs.error) throw subs.error
  if (!subs.data.length) return
  await enviarAvisos(supabase, subs.data.map((suscripcion) => ({ suscripcion, mensaje })), await leerConfig(supabase))
}
