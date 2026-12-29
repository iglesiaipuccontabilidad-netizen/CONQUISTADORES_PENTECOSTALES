/** Texto sin tildes y en minúscula, para buscar y comparar nombres. */
export const normalizar = (texto = '') =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** ¿El nombre contiene todas las palabras buscadas, en cualquier orden? */
export function coincideNombre(nombre: string, busqueda: string): boolean {
  const texto = normalizar(nombre)
  return normalizar(busqueda).split(/\s+/).every((palabra) => texto.includes(palabra))
}
