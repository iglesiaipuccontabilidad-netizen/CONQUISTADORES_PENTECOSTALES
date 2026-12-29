import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, exigirUsuario, leerObjeto, responderError } from '@/lib/api-servidor'
import { endpointPermitido } from '@/lib/avisos'
import { leerConfig } from '@/lib/push'

/** Sesión de un administrador o líder: son quienes reciben avisos. */
async function abrir(request: NextRequest) {
  const acceso = await exigirUsuario(request)
  if (acceso.respuesta) return acceso
  if (acceso.usuario.rol !== 'admin' && acceso.usuario.rol !== 'lider') {
    return { respuesta: responderError('Las notificaciones son para líderes y administradores', 403) }
  }
  return acceso
}

const texto = (valor: unknown, maximo: number): valor is string => typeof valor === 'string' && valor.length > 0 && valor.length <= maximo

// GET /api/notificaciones - Llave pública para suscribir el dispositivo
export async function GET(request: NextRequest) {
  try {
    const acceso = await abrir(request)
    if (acceso.respuesta) return acceso.respuesta
    const config = await leerConfig(acceso.supabase)
    return NextResponse.json({ success: true, clave_publica: config.vapid_publica ?? null })
  } catch (error) {
    return errorInterno('GET /api/notificaciones', error)
  }
}

// POST /api/notificaciones - Activar en este dispositivo
export async function POST(request: NextRequest) {
  try {
    const acceso = await abrir(request)
    if (acceso.respuesta) return acceso.respuesta
    const cuerpo = await leerObjeto(request)
    const llaves = (cuerpo?.keys ?? {}) as Record<string, unknown>
    if (!texto(cuerpo?.endpoint, 1000) || !endpointPermitido(cuerpo.endpoint) || !texto(llaves.p256dh, 200) || !texto(llaves.auth, 100)) {
      return responderError('Este navegador no entregó datos válidos para las notificaciones', 400)
    }
    // Un dispositivo compartido queda a nombre de quien inició sesión
    const { error } = await acceso.supabase.from('push_suscripciones').upsert(
      { usuario_id: acceso.usuario.id, endpoint: cuerpo.endpoint, p256dh: llaves.p256dh, auth: llaves.auth },
      { onConflict: 'endpoint' }
    )
    if (error) return errorInterno('POST /api/notificaciones', error, 'No se pudieron activar')
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorInterno('POST /api/notificaciones', error)
  }
}

// DELETE /api/notificaciones - Desactivar en este dispositivo (cualquier cuenta, solo la propia)
export async function DELETE(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request, { permitirTemporal: true })
    if (acceso.respuesta) return acceso.respuesta
    const cuerpo = await leerObjeto(request)
    if (!texto(cuerpo?.endpoint, 1000)) return responderError('Cuerpo de la petición inválido', 400)
    const { error } = await acceso.supabase.from('push_suscripciones')
      .delete().eq('endpoint', cuerpo.endpoint).eq('usuario_id', acceso.usuario.id)
    if (error) return errorInterno('DELETE /api/notificaciones', error, 'No se pudieron desactivar')
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorInterno('DELETE /api/notificaciones', error)
  }
}
