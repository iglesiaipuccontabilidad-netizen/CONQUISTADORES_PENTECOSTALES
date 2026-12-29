import { NextRequest, NextResponse } from 'next/server'
import {
  errorInterno, esUuid, exigirUsuario, leerObjeto, responderError, type ClienteServidor, type Rol,
} from '@/lib/api-servidor'
import { calcularEdad } from '@/utils/fechas'
import { patronExacto, validarJoven } from '@/utils/validar-joven'

type Contexto = { params: Promise<{ id: string }> }

/** El admin gestiona a todos; el líder, solo a los jóvenes de los grupos que lidera. */
async function lideraGrupo(supabase: ClienteServidor, usuarioId: string, grupoId: string | null) {
  if (!grupoId) return false
  const { data, error } = await supabase.from('grupos').select('lider_id').eq('id', grupoId).maybeSingle()
  if (error) throw error
  return data?.lider_id === usuarioId
}

/** Sesión válida + joven activo + permiso sobre ese joven. */
async function abrirJoven(request: NextRequest, id: string, accion: string) {
  const acceso = await exigirUsuario(request)
  if (acceso.respuesta) return acceso
  const { supabase, usuario } = acceso

  if (!esUuid(id)) return { respuesta: responderError('Joven no encontrado', 404) }
  const { data: joven, error } = await supabase
    .from('jovenes').select('*, grupo:grupos(id, nombre)').eq('id', id).eq('estado', 'activo').maybeSingle()
  if (error) throw error
  if (!joven) return { respuesta: responderError('Joven no encontrado', 404) }

  const permitido = usuario.rol === 'admin' || (usuario.rol === 'lider' && (await lideraGrupo(supabase, usuario.id, joven.grupo_id)))
  if (!permitido) return { respuesta: responderError(`No tienes permisos para ${accion} este joven`, 403) }
  return { respuesta: null, supabase, usuario: usuario as { id: string; rol: Rol }, joven }
}

// GET /api/jovenes/[id] - Detalle de un joven
export async function GET(request: NextRequest, { params }: Contexto) {
  try {
    const abierto = await abrirJoven(request, (await params).id, 'ver')
    if (abierto.respuesta) return abierto.respuesta
    const { joven } = abierto
    return NextResponse.json({ success: true, data: { ...joven, edad: calcularEdad(joven.fecha_nacimiento) } })
  } catch (error) {
    return errorInterno('GET /api/jovenes/[id]', error, 'Error al obtener joven')
  }
}

// PUT /api/jovenes/[id] - Actualizar joven
export async function PUT(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirJoven(request, id, 'actualizar')
    if (abierto.respuesta) return abierto.respuesta
    const { supabase, usuario, joven } = abierto

    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return responderError('Cuerpo de la petición inválido', 400)
    const validacion = validarJoven(cuerpo, joven.fecha_nacimiento)
    if (validacion.error !== null) return responderError(validacion.error, 400)
    const { campos } = validacion

    if ('grupo_id' in cuerpo) {
      const grupoId = cuerpo.grupo_id || null
      if (grupoId !== joven.grupo_id) {
        if (grupoId !== null) {
          if (!esUuid(grupoId)) return responderError('El grupo seleccionado no es válido', 400)
          const { data: grupo, error } = await supabase
            .from('grupos').select('id').eq('id', grupoId).eq('estado', 'activo').maybeSingle()
          if (error) throw error
          if (!grupo) return responderError('El grupo seleccionado no existe', 400)
        }
        // Un líder solo puede mover el joven a otro grupo que también lidere
        if (usuario.rol !== 'admin' && !(await lideraGrupo(supabase, usuario.id, grupoId))) {
          return responderError('Solo puedes asignar el joven a un grupo que lideras', 403)
        }
      }
      campos.grupo_id = grupoId
    }

    if (campos.nombre_completo && campos.nombre_completo !== joven.nombre_completo) {
      const { data: mismos, error } = await supabase
        .from('jovenes').select('id').ilike('nombre_completo', patronExacto(campos.nombre_completo as string)).eq('estado', 'activo').limit(2)
      if (error) throw error
      if (mismos.some((r) => r.id !== id)) return responderError('Ya existe otro joven con ese nombre', 400)
    }

    if (campos.celular && campos.celular !== joven.celular) {
      const { data: repetidos, error } = await supabase
        .from('jovenes').select('id').eq('celular', campos.celular).eq('estado', 'activo').limit(2)
      if (error) throw error
      if (repetidos.some((r) => r.id !== id)) return responderError('Este número de celular ya está registrado', 400)
    }

    if (Object.keys(campos).length === 0) return responderError('No hay cambios para guardar', 400)

    const { data, error } = await supabase.from('jovenes').update(campos).eq('id', id).select().single()
    if (error) throw error
    return NextResponse.json({ success: true, data })
  } catch (error) {
    return errorInterno('PUT /api/jovenes/[id]', error, 'Error al actualizar joven')
  }
}

// DELETE /api/jovenes/[id] - No borra: marca como inactivo
export async function DELETE(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirJoven(request, id, 'eliminar')
    if (abierto.respuesta) return abierto.respuesta

    const { error } = await abierto.supabase.from('jovenes').update({ estado: 'inactivo' }).eq('id', id)
    if (error) throw error
    // Si lideraba un grupo sin tener cuenta, el grupo queda sin líder
    const grupos = await abierto.supabase.from('grupos').update({ lider_joven_id: null }).eq('lider_joven_id', id)
    if (grupos.error) throw grupos.error
    return NextResponse.json({ success: true, message: 'Joven eliminado correctamente' })
  } catch (error) {
    return errorInterno('DELETE /api/jovenes/[id]', error, 'Error al eliminar joven')
  }
}
