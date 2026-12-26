/** Mensaje que envía la API, o el texto alterno si no hay uno. */
export function mensajeDeError(error: unknown, alterno: string): string {
  const respuesta = (error as { response?: { data?: { error?: unknown; message?: unknown } } })?.response?.data
  if (typeof respuesta?.error === 'string') return respuesta.error
  if (typeof respuesta?.message === 'string') return respuesta.message
  return alterno
}
