'use client'

import { useJovenes } from './useJovenes'
import { calcularEdad, partesFecha, proximoCumpleanos } from '../utils/fechas'

export interface CumpleanosDetalle {
  id: string
  nombre_completo: string
  celular: string
  fecha_nacimiento: string
  /** Edad actual */
  edad: number
  /** Edad que cumple este año (hoy y mes) o en el próximo cumpleaños (próximos 30 días) */
  cumple: number
  /** Días para el próximo cumpleaños; 0 = hoy */
  dias: number
}

export const useCumpleanos = () => {
  const { jovenes = [], isLoading, error, refetch } = useJovenes()

  const hoy = new Date()
  const detalles: CumpleanosDetalle[] = jovenes.flatMap((joven) => {
    const proximo = proximoCumpleanos(joven.fecha_nacimiento, hoy)
    if (!proximo) return []
    return [{
      id: joven.id,
      nombre_completo: joven.nombre_completo,
      celular: joven.celular,
      fecha_nacimiento: joven.fecha_nacimiento,
      edad: calcularEdad(joven.fecha_nacimiento, hoy),
      cumple: proximo.cumple,
      dias: proximo.dias,
    }]
  })

  const cumpleanosHoy = detalles.filter((j) => j.dias === 0)
  const proximos30 = detalles
    .filter((j) => j.dias > 0 && j.dias <= 30)
    .sort((a, b) => a.dias - b.dias)
  const jovenesPorMes = detalles
    .filter((j) => partesFecha(j.fecha_nacimiento)!.mes === hoy.getMonth() + 1)
    .map((j) => ({ ...j, cumple: hoy.getFullYear() - partesFecha(j.fecha_nacimiento)!.anio }))
    .sort((a, b) => partesFecha(a.fecha_nacimiento)!.dia - partesFecha(b.fecha_nacimiento)!.dia)

  return {
    isLoading,
    error,
    refetch,
    cumpleanosHoy,
    jovenesPorMes,
    proximos30,
    estadisticasMes: { totalEnMes: jovenesPorMes.length },
    totalJovenes: jovenes.length,
  }
}
