/** Deja el celular en el formato internacional que exige wa.me (57 + 10 dígitos). */
export function celularInternacional(celular?: string | null): string | null {
  const digitos = (celular ?? '').replace(/\D/g, '')
  if (digitos.length === 10) return `57${digitos}`
  if (digitos.length === 12 && digitos.startsWith('57')) return digitos
  return null
}

export function enlaceWhatsApp(celular?: string | null, mensaje?: string): string | null {
  const numero = celularInternacional(celular)
  if (!numero) return null
  return `https://wa.me/${numero}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`
}

/** "300 555 0110" */
export function formatearCelular(celular?: string | null): string {
  const numero = celularInternacional(celular)
  if (!numero) return celular || 'Sin celular'
  return numero.slice(2).replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')
}

export function mensajeCumpleanos(nombre: string): string {
  return `¡Hola ${nombre}! Que Dios te bendiga grandemente en este día de tu cumpleaños. Te deseamos lo mejor, de parte de los Jóvenes de la IPUC Unánimes.`
}
