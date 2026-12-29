import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, esUuid, exigirUsuario, leerObjeto, responderError } from '@/lib/api-servidor'
import { esRepetido, GRUPO_REPETIDO, validarGrupo, conLideresJovenes } from '@/lib/validar-grupo'

type Contexto = { params: Promise<{ id: string }> }

/** Sesión válida + grupo activo + permiso: el admin, o quien lidera ese grupo. */
async function abrirGrupo(request: NextRequest, id: string, accion: string) {
  const acceso = await exigirUsuario(request)
  if (acceso.respuesta) return acceso
  const { supabase, usuario } = acceso

  if (!esUuid(id)) return { respuesta: responderError('Grupo no encontrado', 404) }
  const { data: grupo, error } = await supabase
    .from('grupos')
    .select('*, lider:users!grupos_lider_id_fkey(id, nombre_completo, email)')
    .eq('id', id)
    .eq('estado', 'activo')
    .maybeSingle()
  if (error) throw error
  if (!grupo) return { respuesta: responderError('Grupo no encontrado', 404) }
  if (usuario.rol !== 'admin' && !(usuario.rol === 'lider' && grupo.lider_id === usuario.id)) {
    return { respuesta: responderError(`No tienes permisos para ${accion} este grupo`, 403) }
  }
  return { respuesta: null, supabase, usuario, grupo }
}

// GET /api/grupos/[id] - Detalle de un grupo con sus jóvenes activos
export async function GET(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirGrupo(request, id, 'ver')
    if (abierto.respuesta) return abierto.respuesta

    const { data: jovenes, error } = await abierto.supabase
      .from('jovenes')
      .select('id, nombre_completo, fecha_nacimiento, bautizado, sellado, servidor')
      .eq('grupo_id', id)
      .eq('estado', 'activo')
      .order('nombre_completo')
    if (error) throw error
    const [grupo] = await conLideresJovenes(abierto.supabase, [abierto.grupo])
    return NextResponse.json({ success: true, data: { ...grupo, jovenes } })
  } catch (error) {
    return errorInterno('GET /api/grupos/[id]', error)
  }
}

// PUT /api/grupos/[id] - Actualizar grupo
export async function PUT(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirGrupo(request, id, 'actualizar')
    if (abierto.respuesta) return abierto.respuesta
    const { supabase, usuario } = abierto

    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return responderError('Cuerpo de la petición inválido', 400)
    // Un líder solo cambia el nombre y la descripción: el líder y el estado los decide el admin
    const permitidos = usuario.rol === 'admin' ? ['nombre', 'descripcion', 'lider_id', 'lider_joven_id', 'estado'] : ['nombre', 'descripcion']
    const validacion = await validarGrupo(supabase, cuerpo, permitidos, id, abierto.grupo.nombre)
    if (validacion.error !== null) return responderError(validacion.error, 400)
    if (Object.keys(validacion.campos).length === 0) return responderError('No hay cambios para guardar', 400)

    const { data, error } = await supabase.from('grupos').update({ ...validacion.campos, updated_by: usuario.id }).eq('id', id).select().single()
    if (error) return esRepetido(error) ? responderError(GRUPO_REPETIDO, 400) : errorInterno('PUT /api/grupos/[id]', error, 'Error al actualizar grupo')
    return NextResponse.json({ success: true, data })
  } catch (error) {
    return errorInterno('PUT /api/grupos/[id]', error)
  }
}

// DELETE /api/grupos/[id] - No borra: marca como inactivo (solo admin y sin jóvenes activos)
export async function DELETE(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirGrupo(request, id, 'eliminar')
    if (abierto.respuesta) return abierto.respuesta
    const { supabase, usuario } = abierto
    if (usuario.rol !== 'admin') return responderError('Solo los administradores pueden eliminar grupos', 403)

    const { data: jovenes, error: errorJovenes } = await supabase
      .from('jovenes').select('id').eq('grupo_id', id).eq('estado', 'activo').limit(1)
    if (errorJovenes) throw errorJovenes
    if (jovenes.length) return responderError('No se puede eliminar un grupo que tiene jóvenes activos', 400)

    const { error } = await supabase.from('grupos').update({ estado: 'inactivo' }).eq('id', id)
    if (error) throw error
    return NextResponse.json({ success: true, message: 'Grupo eliminado correctamente' })
  } catch (error) {
    return errorInterno('DELETE /api/grupos/[id]', error, 'Error al eliminar grupo')
  }
}
