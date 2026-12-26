import { esUuid, type ClienteServidor } from './api-servidor'

const MAX_NOMBRE = 100
const MAX_DESCRIPCION = 500

/** Valida los campos de un grupo que vengan en `datos` y devuelve solo los permitidos. */
export async function validarGrupo(
  supabase: ClienteServidor,
  datos: Record<string, unknown>,
  permitidos: readonly string[]
): Promise<{ error: string } | { error: null; campos: Record<string, unknown> }> {
  const campos: Record<string, unknown> = {}
  const viene = (campo: string) => permitidos.includes(campo) && campo in datos

  if (viene('nombre')) {
    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : ''
    if (nombre.length < 3 || nombre.length > MAX_NOMBRE) return { error: `El nombre del grupo debe tener entre 3 y ${MAX_NOMBRE} caracteres` }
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

  if (viene('lider_id')) {
    if (!esUuid(datos.lider_id)) return { error: 'Líder del grupo requerido' }
    const { data: lider, error } = await supabase.from('users').select('rol, estado').eq('id', datos.lider_id).maybeSingle()
    if (error) throw error
    if (!lider || lider.estado !== 'activo' || !['admin', 'lider'].includes(lider.rol)) {
      return { error: 'El líder seleccionado debe ser un administrador o líder activo' }
    }
    campos.lider_id = datos.lider_id
  }

  return { error: null, campos }
}

export const GRUPO_REPETIDO = 'Ese líder ya tiene un grupo con el mismo nombre'
/** Código de Postgres cuando se repite un valor único. */
export const esRepetido = (error: { code?: string }) => error.code === '23505'
