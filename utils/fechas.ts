/**
 * Utilidades para fechas de nacimiento.
 *
 * `new Date('2008-12-26')` se interpreta en UTC, así que en Colombia se
 * muestra un día antes. Aquí las fechas se leen siempre como día local.
 */
export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

const MS_POR_DIA = 1000 * 60 * 60 * 24

export function partesFecha(fecha?: string | null) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '')
  if (!match) return null
  return { anio: Number(match[1]), mes: Number(match[2]), dia: Number(match[3]) }
}

export function calcularEdad(fecha?: string | null, hoy = new Date()): number {
  const f = partesFecha(fecha)
  if (!f) return 0
  const mesActual = hoy.getMonth() + 1
  const yaCumplio = mesActual > f.mes || (mesActual === f.mes && hoy.getDate() >= f.dia)
  return hoy.getFullYear() - f.anio - (yaCumplio ? 0 : 1)
}

/** Días que faltan para el próximo cumpleaños (0 = hoy) y edad que cumple. */
export function proximoCumpleanos(fecha?: string | null, hoy = new Date()) {
  const f = partesFecha(fecha)
  if (!f) return null
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  let proximo = new Date(hoy.getFullYear(), f.mes - 1, f.dia)
  if (proximo < inicioHoy) proximo = new Date(hoy.getFullYear() + 1, f.mes - 1, f.dia)
  return {
    fecha: proximo,
    dias: Math.round((proximo.getTime() - inicioHoy.getTime()) / MS_POR_DIA),
    cumple: proximo.getFullYear() - f.anio,
  }
}

/** "26 de diciembre" (o "26 de diciembre de 2008" con anio = true) */
export function formatearFecha(fecha?: string | null, conAnio = false): string {
  const f = partesFecha(fecha)
  if (!f) return 'Sin fecha'
  return `${f.dia} de ${MESES[f.mes - 1]}${conAnio ? ` de ${f.anio}` : ''}`
}

/** Fecha local en formato YYYY-MM-DD */
export function fechaISO(fecha = new Date()): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

/** Verbo para la lista del mes, según el día en que cumple y el día de hoy. */
export function textoCumpleanos(diaCumple: number, diaHoy: number): string {
  if (diaCumple < diaHoy) return 'Cumplió'
  return diaCumple === diaHoy ? 'Hoy cumple' : 'Cumple'
}
