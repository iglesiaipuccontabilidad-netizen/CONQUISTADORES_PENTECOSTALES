/** Texto sin tildes y en minúscula, para buscar y comparar nombres. */
export const normalizar = (texto = '') =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
