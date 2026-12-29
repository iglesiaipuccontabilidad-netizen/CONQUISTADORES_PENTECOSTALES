import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { verifyUserToken } from './verify-token'

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- el proyecto no tiene tipos generados de la base */
export type ClienteServidor = SupabaseClient<any>

export type Rol = 'admin' | 'lider' | 'usuario' | 'visitante'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FILAS_POR_CONSULTA = 1000

export const esUuid = (valor: unknown): valor is string => typeof valor === 'string' && UUID.test(valor)

export const responderError = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Registra el detalle en el servidor y responde un mensaje sin datos internos. */
export function errorInterno(donde: string, error: unknown, mensaje = 'Error interno del servidor') {
  console.error(`Error en ${donde}:`, error)
  return responderError(mensaje, 500)
}

/** Cliente con service_role: no aplica RLS, así que cada ruta revisa los permisos. */
export function clienteServidor(): ClienteServidor {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

/** Cliente que actúa como el usuario: respeta RLS. */
export function clienteUsuario(token: string): ClienteServidor {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { authorization: `Bearer ${token}` } },
  })
}

/** Lee el cuerpo como objeto JSON. Devuelve null si no lo es. */
export async function leerObjeto(request: NextRequest): Promise<Record<string, unknown> | null> {
  const cuerpo: unknown = await request.json().catch(() => null)
  return cuerpo && typeof cuerpo === 'object' && !Array.isArray(cuerpo) ? (cuerpo as Record<string, unknown>) : null
}

export type UsuarioSesion = { id: string; rol: Rol; es_superadmin: boolean; email: string; debeCambiarContrasena: boolean }

type Acceso =
  | { respuesta: NextResponse }
  | { respuesta: null; token: string; usuario: UsuarioSesion; supabase: ClienteServidor }

/**
 * Exige una sesión válida, una cuenta que no esté desactivada y que no tenga pendiente
 * cambiar la contraseña temporal. Sin fila en `users`, no tiene permisos de gestión.
 */
export async function exigirUsuario(request: NextRequest, { permitirTemporal = false } = {}): Promise<Acceso> {
  const cabecera = request.headers.get('authorization')
  if (!cabecera?.startsWith('Bearer ')) return { respuesta: responderError('Token de autorización requerido', 401) }

  const token = cabecera.slice('Bearer '.length)
  const { user, error: errorToken } = await verifyUserToken(token)
  if (errorToken || !user) return { respuesta: responderError('Token inválido', 401) }

  const supabase = clienteServidor()
  const { data, error } = await supabase.from('users').select('id, rol, estado, es_superadmin').eq('id', user.id).maybeSingle()
  if (error) return { respuesta: errorInterno('la verificación del usuario', error) }
  if (data?.estado && data.estado !== 'activo') {
    return { respuesta: responderError('Tu cuenta está desactivada. Comunícate con un administrador.', 403) }
  }
  const debeCambiarContrasena = user.app_metadata?.debe_cambiar_contrasena === true
  if (debeCambiarContrasena && !permitirTemporal) {
    return { respuesta: responderError('Cambia tu contraseña temporal antes de continuar', 403) }
  }
  const usuario = {
    id: user.id,
    rol: (data?.rol ?? 'usuario') as Rol,
    es_superadmin: data?.es_superadmin === true,
    email: user.email ?? '',
    debeCambiarContrasena,
  }
  return { respuesta: null, token, usuario, supabase }
}

/** Supabase entrega máximo 1000 filas por consulta: pide todas las páginas. */
export async function traerTodo<T>(
  pagina: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<{ data: T[]; error: unknown }> {
  const filas: T[] = []
  for (let desde = 0; ; desde += FILAS_POR_CONSULTA) {
    const { data, error } = await pagina(desde, desde + FILAS_POR_CONSULTA - 1)
    if (error) return { data: [], error }
    filas.push(...(data ?? []))
    if ((data?.length ?? 0) < FILAS_POR_CONSULTA) return { data: filas, error: null }
  }
}
