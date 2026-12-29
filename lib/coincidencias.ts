/**
 * ¿Los datos enviados son de alguien que ya está registrado, aunque escriba su
 * nombre distinto? Sin base de datos: se puede probar solo.
 */
import { normalizar } from '../utils/texto.ts'

export type Persona = { id: string; nombre_completo: string; fecha_nacimiento: string; celular: string }
type Enviado = Omit<Persona, 'id'>

const MAX_SUGERENCIAS = 3
const VACIAS = new Set(['de', 'del', 'la', 'las', 'los', 'y'])

export const nombreComparable = (nombre: string) => normalizar(nombre).trim().replace(/\s+/g, ' ')
const palabras = (nombre: string) => nombreComparable(nombre).split(' ').filter((p) => p.length > 1 && !VACIAS.has(p))

/** Letras que habría que cambiar para pasar de una palabra a la otra. */
function distancia(a: string, b: string): number {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i]
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    fila = nueva
  }
  return fila[b.length]
}

/** Iguales, o con una letra cambiada (dos si la palabra es larga). */
const parecida = (a: string, b: string) =>
  a === b || (Math.min(a.length, b.length) >= 4 && distancia(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1))

function comparar(a: string[], b: string[]) {
  const libres = [...b]
  let comunes = 0
  for (const palabra of a) {
    const i = libres.findIndex((otra) => parecida(palabra, otra))
    if (i >= 0) { comunes++; libres.splice(i, 1) }
  }
  const mismoPrimero = !!a[0] && !!b[0] && parecida(a[0], b[0])
  // Todo el nombre corto está dentro del largo: "David Pérez" y "Juan David Pérez"
  const incluido = comunes >= 2 && comunes === Math.min(a.length, b.length)
  return { comunes, mismoPrimero, incluido }
}

export function buscarCoincidencia<P extends Persona>(enviado: Enviado, registrados: P[]): { id: string | null; parecidos: P[] } {
  const nombre = nombreComparable(enviado.nombre_completo)
  const suyas = palabras(enviado.nombre_completo)

  const evaluados = registrados.map((persona) => {
    const { comunes, mismoPrimero, incluido } = comparar(suyas, palabras(persona.nombre_completo))
    const fecha = persona.fecha_nacimiento.slice(0, 10) === enviado.fecha_nacimiento
    const celular = persona.celular === enviado.celular
    const nombreIgual = nombreComparable(persona.nombre_completo) === nombre
    // Hermanos comparten apellidos, y los gemelos la fecha: por eso se mira el primer nombre
    const nombreCercano = incluido || (mismoPrimero && comunes >= 2)
    const seguro = nombreIgual || (fecha && nombreCercano) || (fecha && celular && (mismoPrimero || incluido))
    const puntos = comunes + (fecha ? 2 : 0) + (celular ? 2 : 0)
    return { persona, seguro, orden: (nombreIgual ? 100 : 0) + puntos, puntos }
  }).sort((a, b) => b.orden - a.orden)

  const id = evaluados.find((e) => e.seguro)?.persona.id ?? null
  return {
    id,
    parecidos: evaluados.filter((e) => e.persona.id !== id && e.puntos >= 2).slice(0, MAX_SUGERENCIAS).map((e) => e.persona),
  }
}
