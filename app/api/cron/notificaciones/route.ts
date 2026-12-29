import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { clienteServidor, errorInterno, responderError, traerTodo } from '@/lib/api-servidor'
import { avisosDelDia, hoyEnColombia } from '@/lib/avisos'
import { enviarAvisos, leerConfig } from '@/lib/push'
import { fechaISO } from '@/utils/fechas'

const iguales = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

// POST /api/cron/notificaciones - Cumpleaños del día. Lo llama la base cada mañana.
export async function POST(request: NextRequest) {
  try {
    const supabase = clienteServidor()
    const config = await leerConfig(supabase)
    const enviado = request.headers.get('authorization') ?? ''
    if (!config.cron_secreto || !iguales(enviado, `Bearer ${config.cron_secreto}`)) return responderError('No autorizado', 401)

    const hoy = hoyEnColombia()
    // Primero se marca el día: si la tarea se repite, no llegan dos avisos
    const marca = await supabase.from('notificaciones_enviadas').insert({ fecha: fechaISO(hoy) })
    if (marca.error?.code === '23505') return NextResponse.json({ success: true, enviados: 0, repetido: true })
    if (marca.error) return errorInterno('cron de notificaciones', marca.error)

    const [jovenes, grupos, usuarios, subs] = await Promise.all([
      traerTodo<{ id: string; nombre_completo: string; fecha_nacimiento: string; grupo_id: string | null }>((desde, hasta) =>
        supabase.from('jovenes').select('id, nombre_completo, fecha_nacimiento, grupo_id').eq('estado', 'activo').order('nombre_completo').range(desde, hasta)
      ),
      supabase.from('grupos').select('id, lider_id').eq('estado', 'activo'),
      supabase.from('users').select('id, rol').eq('estado', 'activo').in('rol', ['admin', 'lider']),
      supabase.from('push_suscripciones').select('endpoint, p256dh, auth, usuario_id'),
    ])
    const fallo = jovenes.error ?? grupos.error ?? usuarios.error ?? subs.error
    if (fallo) return errorInterno('cron de notificaciones', fallo)

    const avisos = avisosDelDia({ jovenes: jovenes.data, grupos: grupos.data!, usuarios: usuarios.data!, hoy })
    const envios = avisos.flatMap(({ usuarioId, ...mensaje }) =>
      subs.data!.filter((s) => s.usuario_id === usuarioId).map((suscripcion) => ({ suscripcion, mensaje }))
    )
    return NextResponse.json({ success: true, ...(await enviarAvisos(supabase, envios, config)) })
  } catch (error) {
    return errorInterno('cron de notificaciones', error)
  }
}
