import { NextRequest, NextResponse } from 'next/server'
import { errorInterno, esUuid, exigirUsuario, leerObjeto, responderError } from '@/lib/api-servidor'
import { registrarCambioDeCuenta } from '@/lib/actividad'
import { GRUPO_REPETIDO, esRepetido } from '@/lib/validar-grupo'
import { errorDeCambio, generarContrasenaTemporal, gruposSinRelevo, puedeAdministrar, validarNombre } from '@/lib/usuarios'

type Contexto = { params: Promise<{ id: string }> }

/** Sesión de administrador + cuenta que existe. */
async function abrirCuenta(request: NextRequest, id: string) {
  const acceso = await exigirUsuario(request)
  if (acceso.respuesta) return acceso
  const { supabase, usuario } = acceso
  if (usuario.rol !== 'admin') return { respuesta: responderError('No tienes permisos para administrar usuarios', 403) }
  if (!esUuid(id)) return { respuesta: responderError('Usuario no encontrado', 404) }
  const { data: cuenta, error } = await supabase
    .from('users').select('id, nombre_completo, rol, estado, es_superadmin').eq('id', id).maybeSingle()
  if (error) throw error
  if (!cuenta) return { respuesta: responderError('Usuario no encontrado', 404) }
  if (usuario.id !== id && !puedeAdministrar(usuario, cuenta)) {
    return { respuesta: responderError('No tienes permisos para cambiar esta cuenta', 403) }
  }
  return { respuesta: null, supabase, usuario, cuenta }
}

const listaDeIds = (valor: unknown): string[] | null =>
  valor === undefined ? [] : Array.isArray(valor) && valor.length <= 100 && valor.every(esUuid) ? [...new Set(valor)] : null

// PATCH /api/users/[id] - Nombre, rol, estado y grupos que lidera
export async function PATCH(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirCuenta(request, id)
    if (abierto.respuesta) return abierto.respuesta
    const { supabase, usuario, cuenta } = abierto

    const cuerpo = await leerObjeto(request)
    if (!cuerpo) return responderError('Cuerpo de la petición inválido', 400)

    const campos: { nombre_completo?: string; rol?: string; estado?: string } = {}
    if ('nombre' in cuerpo) {
      const nombre = validarNombre(cuerpo.nombre)
      if (!nombre) return responderError('El nombre debe tener entre 3 y 100 caracteres', 400)
      if (nombre !== cuenta.nombre_completo) campos.nombre_completo = nombre
    }
    if ('rol' in cuerpo) {
      if (cuerpo.rol !== 'admin' && cuerpo.rol !== 'lider' && cuerpo.rol !== 'usuario') return responderError('El rol no es válido', 400)
      if (cuerpo.rol !== cuenta.rol) campos.rol = cuerpo.rol
    }
    if ('estado' in cuerpo) {
      if (cuerpo.estado !== 'activo' && cuerpo.estado !== 'inactivo') return responderError('El estado no es válido', 400)
      if (cuerpo.estado !== cuenta.estado) campos.estado = cuerpo.estado
    }
    const prohibido = errorDeCambio(usuario, cuenta, campos)
    if (prohibido) return responderError(prohibido, usuario.id === id ? 400 : 403)

    const asignar = listaDeIds(cuerpo.grupos)
    const traspasos = (cuerpo.traspasos ?? {}) as Record<string, unknown>
    if (!asignar || typeof traspasos !== 'object' || Array.isArray(traspasos)) return responderError('Los grupos no son válidos', 400)

    const { data: grupos, error: errorGrupos } = await supabase.from('grupos').select('id, nombre, lider_id, estado')
    if (errorGrupos) throw errorGrupos
    const liderados = grupos.filter((g) => g.lider_id === id && g.estado === 'activo').map((g) => g.id)
    const nuevo = { rol: campos.rol ?? cuenta.rol, estado: campos.estado ?? cuenta.estado }

    const relevos = Object.entries(traspasos)
    if (relevos.some(([grupo, lider]) => !liderados.includes(grupo) || !esUuid(lider) || lider === id)) {
      return responderError('El nuevo líder del grupo no es válido', 400)
    }
    if (gruposSinRelevo(liderados, nuevo, traspasos as Record<string, string>).length) {
      return responderError('Elige quién va a liderar cada grupo antes de guardar', 400)
    }
    if (relevos.length) {
      const { data: lideres, error } = await supabase
        .from('users').select('id, rol, estado').in('id', relevos.map(([, lider]) => lider as string))
      if (error) throw error
      const valido = (lider: unknown) =>
        lideres.some((l) => l.id === lider && l.estado === 'activo' && (l.rol === 'admin' || l.rol === 'lider'))
      if (!relevos.every(([, lider]) => valido(lider))) return responderError('El nuevo líder debe ser un administrador o líder activo', 400)
    }
    if (asignar.length) {
      if (nuevo.estado !== 'activo' || (nuevo.rol !== 'admin' && nuevo.rol !== 'lider')) {
        return responderError('Solo un administrador o líder activo puede liderar un grupo', 400)
      }
      if (!asignar.every((g) => grupos.some((x) => x.id === g && x.estado === 'activo'))) {
        return responderError('El grupo seleccionado no existe', 400)
      }
    }

    // Comprobar los nombres repetidos antes de escribir nada
    const movimientos = [
      ...relevos.map(([grupo, lider]) => ({ grupo, lider: lider as string })),
      ...asignar.filter((g) => !liderados.includes(g)).map((grupo) => ({ grupo, lider: id })),
    ]
    const finales = grupos.map((g) => ({ ...g, lider_id: movimientos.find((m) => m.grupo === g.id)?.lider ?? g.lider_id }))
    const repetido = movimientos.some(({ grupo, lider }) => {
      const movido = finales.find((g) => g.id === grupo)!
      return finales.some((g) => g.id !== grupo && g.lider_id === lider && g.nombre === movido.nombre)
    })
    if (repetido) return responderError(GRUPO_REPETIDO, 400)

    for (const { grupo, lider } of movimientos) {
      const { error } = await supabase.from('grupos').update({ lider_id: lider, lider_joven_id: null }).eq('id', grupo)
      if (error) return esRepetido(error) ? responderError(GRUPO_REPETIDO, 400) : errorInterno('PATCH /api/users/[id]', error, 'Error al cambiar el líder')
    }
    if (Object.keys(campos).length) {
      const { error } = await supabase.from('users').update(campos).eq('id', id)
      if (error) return errorInterno('PATCH /api/users/[id]', error, 'Error al actualizar usuario')
    }
    if (Object.keys(campos).length || movimientos.length) {
      await registrarCambioDeCuenta(supabase, usuario.id, 'UPDATE', id, { ...campos, grupos: movimientos })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorInterno('PATCH /api/users/[id]', error, 'Error al actualizar usuario')
  }
}

// POST /api/users/[id] - Nueva contraseña temporal
export async function POST(request: NextRequest, { params }: Contexto) {
  try {
    const { id } = await params
    const abierto = await abrirCuenta(request, id)
    if (abierto.respuesta) return abierto.respuesta
    const { supabase, usuario } = abierto
    if (usuario.id === id) return responderError('Tu propia contraseña se cambia en Ajustes', 400)

    const contrasena = generarContrasenaTemporal()
    const { error } = await supabase.auth.admin.updateUserById(id, {
      password: contrasena,
      app_metadata: { debe_cambiar_contrasena: true },
    })
    if (error) return errorInterno('POST /api/users/[id]', error, 'No se pudo crear la contraseña')
    await registrarCambioDeCuenta(supabase, usuario.id, 'UPDATE', id, { contrasena_temporal: true })
    return NextResponse.json({ success: true, contrasena_temporal: contrasena })
  } catch (error) {
    return errorInterno('POST /api/users/[id]', error)
  }
}
