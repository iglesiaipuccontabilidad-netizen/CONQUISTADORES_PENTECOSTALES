/**
 * Reglas de usuarios y niveles. Sin dependencias en tiempo de ejecución:
 * las usan las rutas, la pantalla y las pruebas.
 *
 * Niveles: superadministrador (rol admin + es_superadmin), administrador del
 * comité (rol admin) y líder de subgrupo (rol lider).
 */

export type RolAsignable = 'admin' | 'lider' | 'usuario'
export type Cuenta = { id: string; rol: string; es_superadmin: boolean }

const MAYUSCULAS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
const MINUSCULAS = 'abcdefghijkmnpqrstuvwxyz'
const NUMEROS = '23456789'
const TODOS = MAYUSCULAS + MINUSCULAS + NUMEROS
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Entero al azar en [0, n) sin sesgo. */
function alAzar(n: number): number {
  const limite = Math.floor(0x100000000 / n) * n
  const valor = new Uint32Array(1)
  do crypto.getRandomValues(valor)
  while (valor[0] >= limite)
  return valor[0] % n
}

export function generarContrasenaTemporal(): string {
  const letras = [MAYUSCULAS, MINUSCULAS, NUMEROS].map((grupo) => grupo[alAzar(grupo.length)])
  while (letras.length < 12) letras.push(TODOS[alAzar(TODOS.length)])
  for (let i = letras.length - 1; i > 0; i--) {
    const j = alAzar(i + 1)
    ;[letras[i], letras[j]] = [letras[j], letras[i]]
  }
  return letras.join('')
}

export function validarNombre(valor: unknown): string | null {
  const nombre = typeof valor === 'string' ? valor.trim() : ''
  return nombre.length >= 3 && nombre.length <= 100 ? nombre : null
}

export function validarAlta(
  d: Record<string, unknown>
): { error: string } | { error: null; campos: { nombre_completo: string; email: string; rol: 'admin' | 'lider' } } {
  const nombre = validarNombre(d.nombre)
  if (!nombre) return { error: 'El nombre debe tener entre 3 y 100 caracteres' }
  const email = typeof d.email === 'string' ? d.email.trim().toLowerCase() : ''
  if (email.length > 254 || !CORREO.test(email)) return { error: 'Escribe un correo válido' }
  if (d.rol !== 'admin' && d.rol !== 'lider') return { error: 'Elige el rol de la cuenta' }
  return { error: null, campos: { nombre_completo: nombre, email, rol: d.rol } }
}

export function rolesQuePuedeDar(actor: Cuenta): RolAsignable[] {
  if (actor.rol !== 'admin') return []
  return actor.es_superadmin ? ['admin', 'lider', 'usuario'] : ['lider', 'usuario']
}

/** ¿Puede `actor` editar la cuenta `objetivo`? */
export function puedeAdministrar(actor: Cuenta, objetivo: Cuenta): boolean {
  if (actor.rol !== 'admin') return false
  if (actor.es_superadmin) return true
  return !objetivo.es_superadmin && objetivo.rol !== 'admin'
}

/** Motivo por el que no se permite el cambio, o null. */
export function errorDeCambio(actor: Cuenta, objetivo: Cuenta, cambios: { rol?: string; estado?: string }): string | null {
  const cambiaRol = cambios.rol !== undefined && cambios.rol !== objetivo.rol
  if (actor.id === objetivo.id) {
    if (cambiaRol || (cambios.estado !== undefined && cambios.estado !== 'activo')) {
      return 'No puedes cambiar tu propio rol ni desactivar tu cuenta'
    }
    return null
  }
  if (!puedeAdministrar(actor, objetivo)) return 'No tienes permisos para cambiar esta cuenta'
  if (cambiaRol && !rolesQuePuedeDar(actor).includes(cambios.rol as RolAsignable)) return 'No tienes permisos para dar ese rol'
  return null
}

/** Grupos que la persona lidera, dejaría de poder liderar y no tienen relevo. */
export function gruposSinRelevo(
  liderados: string[],
  nuevo: { rol: string; estado: string },
  traspasos: Record<string, string>
): string[] {
  const puedeLiderar = nuevo.estado === 'activo' && (nuevo.rol === 'admin' || nuevo.rol === 'lider')
  return puedeLiderar ? [] : liderados.filter((id) => !traspasos[id])
}

export function etiquetaRol(rol: string, esSuperadmin?: boolean): string {
  if (rol === 'admin') return esSuperadmin ? 'Superadministrador' : 'Administrador del comité'
  if (rol === 'lider') return 'Líder de subgrupo'
  return 'Sin permisos'
}
