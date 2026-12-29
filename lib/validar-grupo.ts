import { patronExacto } from '@/utils/validar-joven'
import { esUuid, type ClienteServidor } from './api-servidor'

const MAX_NOMBRE = 100
const MAX_DESCRIPCION = 500

const puedeLiderar = (u: { rol: string; estado: string }) => u.estado === 'activo' && ['admin', 'lider'].includes(u.rol)

/**
 * Quién lidera: una cuenta (`lider_id`), un joven registrado sin cuenta
 * (`lider_joven_id`) o nadie todavía. Si el joven ya tiene cuenta, se usa la cuenta.
 */
async function validarLider(supabase: ClienteServidor, datos: Record<string, unknown>) {
  const cuenta = datos.lider_id || null
  const joven = datos.lider_joven_id || null
  const lider = (lider_id: unknown, lider_joven_id: unknown) => ({ error: null, campos: { lider_id, lider_joven_id } })
  if (cuenta && joven) return { error: 'Elige un solo líder' }

  if (cuenta) {
    if (!esUuid(cuenta)) return { error: 'El líder no es válido' }
    const { data, error } = await supabase.from('users').select('rol, estado').eq('id', cuenta).maybeSingle()
    if (error) throw error
    if (!data || !puedeLiderar(data)) return { error: 'El líder seleccionado debe ser un administrador o líder activo' }
    return lider(cuenta, null)
  }
  if (!joven) return lider(null, null)

  if (!esUuid(joven)) return { error: 'La persona elegida no está registrada' }
  const registrado = await supabase.from('jovenes').select('id').eq('id', joven).eq('estado', 'activo').maybeSingle()
  if (registrado.error) throw registrado.error
  if (!registrado.data) return { error: 'La persona elegida no está registrada' }

  const propia = await supabase.from('users').select('id, rol, estado').eq('joven_id', joven).maybeSingle()
  if (propia.error) throw propia.error
  if (!propia.data) return lider(null, joven)
  if (propia.data.estado !== 'activo') return { error: 'La cuenta de esa persona está desactivada. Reactívala en Usuarios.' }
  if (!puedeLiderar(propia.data)) return { error: 'Esa persona tiene una cuenta sin permisos. Dale el rol de líder en Usuarios.' }
  return lider(propia.data.id, null)
}

/** Valida los campos de un grupo que vengan en `datos` y devuelve solo los permitidos. */
export async function validarGrupo(
  supabase: ClienteServidor,
  datos: Record<string, unknown>,
  permitidos: readonly string[],
  grupoId?: string,
  nombreActual?: string
): Promise<{ error: string } | { error: null; campos: Record<string, unknown> }> {
  let campos: Record<string, unknown> = {}
  const viene = (campo: string) => permitidos.includes(campo) && campo in datos

  if (viene('nombre')) {
    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim().replace(/\s+/g, ' ') : ''
    if (nombre.length < 3 || nombre.length > MAX_NOMBRE) return { error: `El nombre del grupo debe tener entre 3 y ${MAX_NOMBRE} caracteres` }
    if (nombre !== nombreActual) {
      const { data, error } = await supabase
        .from('grupos').select('id').ilike('nombre', patronExacto(nombre)).eq('estado', 'activo')
      if (error) throw error
      if (data.some((g) => g.id !== grupoId)) return { error: 'Ya existe un grupo con ese nombre' }
    }
    campos.nombre = nombre
  }

  if (viene('descripcion')) {
    const descripcion = datos.descripcion ?? ''
    if (typeof descripcion !== 'string' || descripcion.trim().length > MAX_DESCRIPCION) {
      return { error: `La descripción no puede superar ${MAX_DESCRIPCION} caracteres` }
    }
    campos.descripcion = descripcion.trim() || null
  }

  if (viene('estado')) {
    if (datos.estado !== 'activo' && datos.estado !== 'inactivo') return { error: 'El estado del grupo no es válido' }
    campos.estado = datos.estado
  }

  if (viene('lider_id') || viene('lider_joven_id')) {
    const validado = await validarLider(supabase, datos)
    if (validado.error !== null) return { error: validado.error! }
    campos = { ...campos, ...validado.campos }
  }

  return { error: null, campos }
}

/** Pone el nombre de los líderes que son jóvenes sin cuenta. */
export async function conLideresJovenes<G extends { lider?: unknown; lider_joven_id?: string | null }>(
  supabase: ClienteServidor,
  grupos: G[]
): Promise<G[]> {
  const ids = grupos.flatMap((g) => (!g.lider && g.lider_joven_id ? [g.lider_joven_id] : []))
  if (!ids.length) return grupos
  const { data, error } = await supabase.from('jovenes').select('id, nombre_completo').in('id', ids).eq('estado', 'activo')
  if (error) throw error
  return grupos.map((g) => {
    const joven = !g.lider && data.find((j) => j.id === g.lider_joven_id)
    return joven ? { ...g, lider: { ...joven, sin_acceso: true } } : g
  })
}

export const GRUPO_REPETIDO = 'Ese líder ya tiene un grupo con el mismo nombre'
/** Código de Postgres cuando se repite un valor único. */
export const esRepetido = (error: { code?: string }) => error.code === '23505'
