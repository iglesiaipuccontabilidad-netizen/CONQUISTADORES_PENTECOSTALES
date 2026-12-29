/**
 * Qué se le avisa a cada persona. Sin base de datos ni red: se puede probar solo.
 * Administradores: todos los jóvenes. Líderes: los de los grupos que lideran.
 */
import { proximoCumpleanos } from '../utils/fechas.ts'

export interface Aviso {
  usuarioId: string
  titulo: string
  cuerpo: string
  url: string
}

type Joven = { id: string; nombre_completo: string; fecha_nacimiento: string; grupo_id: string | null }

const SERVICIOS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com']
const SUFIJOS = ['.push.apple.com', '.notify.windows.com']

/** La dirección la envía el navegador: solo se aceptan sus servicios de notificaciones. */
export function endpointPermitido(endpoint: string): boolean {
  try {
    const { protocol, hostname } = new URL(endpoint)
    return protocol === 'https:' && (SERVICIOS.includes(hostname) || SUFIJOS.some((s) => hostname.endsWith(s)))
  } catch {
    return false
  }
}

export function hoyEnColombia(ahora = new Date()): Date {
  const [anio, mes, dia] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora).split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

const nombres = (lista: Joven[]) =>
  lista.length <= 4 ? lista.map((j) => j.nombre_completo).join(', ') : `${lista.slice(0, 3).map((j) => j.nombre_completo).join(', ')} y ${lista.length - 3} más`

export function avisosDelDia({ jovenes, grupos, usuarios, hoy }: {
  jovenes: Joven[]
  grupos: { id: string; lider_id: string | null }[]
  usuarios: { id: string; rol: string }[]
  hoy: Date
}): Aviso[] {
  return usuarios.flatMap((usuario) => {
    if (usuario.rol !== 'admin' && usuario.rol !== 'lider') return []
    const propios = new Set(grupos.filter((g) => g.lider_id === usuario.id).map((g) => g.id))
    const visibles = usuario.rol === 'admin' ? jovenes : jovenes.filter((j) => j.grupo_id && propios.has(j.grupo_id))

    const enDias = (dias: number) => visibles.filter((j) => proximoCumpleanos(j.fecha_nacimiento, hoy)?.dias === dias)
    const deHoy = enDias(0)
    const deManana = enDias(1)
    if (!deHoy.length && !deManana.length) return []

    const [principales, cuando] = deHoy.length ? [deHoy, 'hoy'] : [deManana, 'mañana']
    // Título corto para que el celular no lo corte; los nombres van en el texto
    const titulo = `🎂 Cumpleaños de ${cuando}${principales.length > 1 ? ` (${principales.length})` : ''}`
    const lineas = [
      principales.length === 1
        ? `${principales[0].nombre_completo} cumple ${proximoCumpleanos(principales[0].fecha_nacimiento, hoy)!.cumple}. Toca para felicitar.`
        : `${nombres(principales)}. Toca para felicitar.`,
      ...(deHoy.length && deManana.length ? [`Mañana: ${nombres(deManana)}.`] : []),
    ]
    return [{ usuarioId: usuario.id, titulo, cuerpo: lineas.join(' '), url: '/dashboard/cumpleanos' }]
  })
}
