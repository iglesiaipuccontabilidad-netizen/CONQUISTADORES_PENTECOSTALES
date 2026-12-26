import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, esUuid, exigirUsuario, leerObjeto, responderError } from '@/lib/api-servidor'

type Contexto = { params: Promise<{ id: string }> }

// POST /api/grupos/[id]/jovenes - Agregar jóvenes a un grupo
export async function POST(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const acceso = await exigirUsuario(request)
    if (acceso.respuesta) return acceso.respuesta
    const { supabase, usuario } = acceso
    if (!esUuid(id)) return responderError('Grupo no encontrado', 404)

    const { data: grupo, error: errorGrupo } = await supabase
      .from('grupos').select('id, lider_id').eq('id', id).eq('estado', 'activo').maybeSingle()
    if (errorGrupo) throw errorGrupo
    if (!grupo) return responderError('Grupo no encontrado', 404)
    const esAdmin = usuario.rol === 'admin'
    if (!esAdmin && !(usuario.rol === 'lider' && grupo.lider_id === usuario.id)) {
      return responderError('No tienes permisos para agregar jóvenes a este grupo', 403)
    }

    const cuerpo = await leerObjeto(request)
    const ids = cuerpo?.joven_ids
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(esUuid)) {
      return responderError('Elige entre 1 y 200 jóvenes', 400)
    }

    let cambio = supabase.from('jovenes').update({ grupo_id: id }).in('id', ids).eq('estado', 'activo')
    if (!esAdmin) {
      // La condición va en la escritura: si otro líder ya lo tomó, no se le quita
      const { data: propios, error } = await supabase.from('grupos').select('id').eq('lider_id', usuario.id)
      if (error) throw error
      cambio = cambio.or(`grupo_id.is.null,grupo_id.in.(${propios.map((g) => g.id).join(',')})`)
    }
    const { data, error } = await cambio.select('id')
    if (error) throw error

    const agregados = data.map((j) => j.id as string)
    return NextResponse.json({ success: true, agregados, rechazados: ids.filter((j) => !agregados.includes(j)) })
  } catch (error) {
    return errorInterno('POST /api/grupos/[id]/jovenes', error, 'Error al agregar jóvenes')
  }
}
