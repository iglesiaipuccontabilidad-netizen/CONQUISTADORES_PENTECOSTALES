import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, exigirUsuario, responderError } from '@/lib/api-servidor'

// GET /api/users - Usuarios activos que pueden ser líderes (solo admin)
export async function GET(request: NextRequest) {
  try {
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (usuario.rol !== 'admin') return responderError('No tienes permisos para ver la lista de usuarios', 403)

    const { data, error } = await supabase
      .from('users')
      .select('id, nombre_completo, email, rol')
      .in('rol', ['admin', 'lider'])
      .eq('estado', 'activo')
      .order('nombre_completo')
    if (error) return errorInterno('GET /api/users', error, 'Error al obtener usuarios')
    return NextResponse.json({ success: true, data, count: data.length })
  } catch (error) {
    return errorInterno('GET /api/users', error)
  }
}
