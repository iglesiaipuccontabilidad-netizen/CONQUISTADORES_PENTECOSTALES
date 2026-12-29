import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, exigirUsuario } from '@/lib/api-servidor'
import { enviarAvisos, leerConfig } from '@/lib/push'

// POST /api/notificaciones/prueba - Enviar una prueba a los dispositivos propios
export async function POST(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    const { data, error } = await supabase.from('push_suscripciones').select('endpoint, p256dh, auth, usuario_id').eq('usuario_id', usuario.id)
    if (error) return errorInterno('POST /api/notificaciones/prueba', error)
    const mensaje = { titulo: 'Conquistadores', cuerpo: '¡Listo! Así te avisaremos de los cumpleaños.', url: '/dashboard/cumpleanos' }
    const resultado = await enviarAvisos(supabase, data.map((suscripcion) => ({ suscripcion, mensaje })), await leerConfig(supabase))
    return NextResponse.json({ success: true, ...resultado })
  } catch (error) {
    return errorInterno('POST /api/notificaciones/prueba', error, 'No se pudo enviar la prueba')
  }
}
