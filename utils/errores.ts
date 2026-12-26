/** Mensaje que envía la API, o el texto alterno si no hay uno. */
export function mensajeDeError(error: unknown, alterno: string): string {
  const respuesta = (error as { response?: { data?: { error?: unknown; message?: unknown } } })?.response?.data
  if (typeof respuesta?.error === 'string') return respuesta.error
  if (typeof respuesta?.message === 'string') return respuesta.message
  return alterno
}

/** Código HTTP del error, o 0 si no hubo respuesta (sin internet o servidor colgado). */
export function estadoDeError(error: unknown): number {
  return (error as { response?: { status?: number } } | null)?.response?.status ?? 0
}
