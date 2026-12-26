import { partesFecha } from './fechas'
import { validatorsColombia } from './validators'

const MAX_NOMBRE = 120
const MAX_DIRECCION = 200
const CASILLAS = ['bautizado', 'sellado', 'servidor', 'simpatizante'] as const

function fechaExiste(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const f = partesFecha(valor)!
  const fecha = new Date(Date.UTC(f.anio, f.mes - 1, f.dia))
  return fecha.getUTCMonth() === f.mes - 1 && fecha.getUTCDate() === f.dia
}

/**
 * Valida en el servidor los campos editables de un joven que vengan en `datos`.
 * Devuelve solo esos campos, ya limpios, o el primer error.
 * `fechaActual`: al editar, el rango de edad solo se exige si la fecha cambia.
 */
export function validarJoven(
  datos: Record<string, unknown>,
  fechaActual?: string | null
): { error: string } | { error: null; campos: Record<string, unknown> } {
  const campos: Record<string, unknown> = {}

  if ('nombre_completo' in datos) {
    const nombre = typeof datos.nombre_completo === 'string' ? datos.nombre_completo.trim().replace(/\s+/g, ' ') : ''
    if (nombre.length < 3 || nombre.length > MAX_NOMBRE) return { error: `El nombre debe tener entre 3 y ${MAX_NOMBRE} caracteres` }
    campos.nombre_completo = nombre
  }

  if ('fecha_nacimiento' in datos) {
    const fecha = datos.fecha_nacimiento
    if (!fechaExiste(fecha)) return { error: 'La fecha de nacimiento no es válida' }
    if (fecha !== fechaActual?.slice(0, 10) && !validatorsColombia.validateAgeRange(fecha)) {
      return { error: 'La edad debe estar entre 12 y 35 años' }
    }
    campos.fecha_nacimiento = fecha
  }

  if ('celular' in datos) {
    if (typeof datos.celular !== 'string' || !/^[\d\s()+-]+$/.test(datos.celular) || !validatorsColombia.validateCelular(datos.celular)) {
      return { error: 'El celular debe tener 10 dígitos (ej: 3113678555)' }
    }
    campos.celular = validatorsColombia.formatCelular(datos.celular)
  }

  if ('direccion' in datos) {
    const direccion = datos.direccion ?? ''
    if (typeof direccion !== 'string' || direccion.trim().length > MAX_DIRECCION) {
      return { error: `La dirección no puede superar ${MAX_DIRECCION} caracteres` }
    }
    campos.direccion = direccion.trim() || null
  }

  for (const casilla of CASILLAS) {
    if (!(casilla in datos)) continue
    const valor = datos[casilla] ?? false
    if (typeof valor !== 'boolean') return { error: 'El estado espiritual no es válido' }
    campos[casilla] = valor
  }

  return { error: null, campos }
}

/** Texto para `ilike` que busca el valor exacto, sin distinguir mayúsculas. */
export const patronExacto = (texto: string) => texto.replace(/[\\%_]/g, '\\$&')
