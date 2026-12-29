import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, exigirUsuario, responderError, traerTodo } from '@/lib/api-servidor'

// GET /api/jovenes/sin-grupo - Solo nombre e id, para que un líder pueda agregarlos a su grupo
export async function GET(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin' && usuario.rol !== 'lider') return responderError('No tienes permisos', 403)

    const { data, error } = await traerTodo((desde, hasta) =>
      supabase.from('jovenes').select('id, nombre_completo').eq('estado', 'activo').is('grupo_id', null)
        .order('nombre_completo').order('id').range(desde, hasta)
    )
    if (error) return errorInterno('GET /api/jovenes/sin-grupo', error, 'Error al obtener jóvenes')
    return NextResponse.json({ success: true, data })
  } catch (error) {
    return errorInterno('GET /api/jovenes/sin-grupo', error)
  }
}
