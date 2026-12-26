import type { ClienteServidor } from './api-servidor'

/** Deja constancia de un cambio en una cuenta. Si falla, no se deshace el cambio. */
export async function registrarCambioDeCuenta(
  supabase: ClienteServidor,
  actorId: string,
  accion: 'CREATE' | 'UPDATE',
  cuentaId: string,
  detalles?: Record<string, unknown>
) {
  const { error } = await supabase
    .from('actividad_usuarios')
    .insert({ usuario_id: actorId, accion, tabla_afectada: 'users', registro_id: cuentaId, detalles: detalles ?? null })
  if (error) console.error('No se pudo registrar la actividad:', error)
}
