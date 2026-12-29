/** Tarjeta de cumpleaños para compartir: se dibuja en el navegador. */

export const VERSICULOS = [
  ['Jehová te bendiga, y te guarde.', 'Números 6:24'],
  ['Pon asimismo tu delicia en Jehová, y él te concederá las peticiones de tu corazón.', 'Salmos 37:4'],
  ['Ninguno tenga en poco tu juventud, sino sé ejemplo de los creyentes.', '1 Timoteo 4:12'],
  ['Todo lo puedo en Cristo que me fortalece.', 'Filipenses 4:13'],
  ['Fíate de Jehová de todo tu corazón, y no estribes en tu prudencia.', 'Proverbios 3:5'],
  ['Mira que te mando que te esfuerces y seas valiente.', 'Josué 1:9'],
] as const

/** Siempre el mismo para la misma persona, y distinto entre personas. */
export function versiculoPara(clave: string) {
  const suma = [...clave].reduce((total, letra) => (total * 31 + letra.charCodeAt(0)) % 100_003, 7)
  return VERSICULOS[suma % VERSICULOS.length]
}

export function partirLineas(texto: string, ancho: number, medir: (t: string) => number): string[] {
  const lineas: string[] = []
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const junta = lineas.length ? `${lineas[lineas.length - 1]} ${palabra}` : palabra
    if (lineas.length && medir(junta) <= ancho) lineas[lineas.length - 1] = junta
    else lineas.push(palabra)
  }
  return lineas
}

const ANCHO = 1080
const ALTO = 1350
const LETRA = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

const cargar = (src: string) =>
  new Promise<HTMLImageElement | null>((listo) => {
    const imagen = new Image()
    imagen.onload = () => listo(imagen)
    imagen.onerror = () => listo(null)
    imagen.src = src
  })

export async function dibujarTarjeta(nombre: string, clave: string): Promise<Blob> {
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO
  lienzo.height = ALTO
  const c = lienzo.getContext('2d')
  if (!c) throw new Error('El navegador no permite crear la imagen')

  const fondo = c.createLinearGradient(0, 0, 0, ALTO)
  fondo.addColorStop(0, '#00338D')
  fondo.addColorStop(1, '#020b24')
  c.fillStyle = fondo
  c.fillRect(0, 0, ANCHO, ALTO)
  c.strokeStyle = '#F5A623'
  c.lineWidth = 6
  c.strokeRect(36, 36, ANCHO - 72, ALTO - 72)

  c.textAlign = 'center'
  const logo = await cargar('/icon-512.png')
  if (logo) c.drawImage(logo, ANCHO / 2 - 110, 90, 220, 220)

  const escribir = (texto: string, y: number, tamano: number, color: string, peso = 400, interlinea = 1.25) => {
    c.font = `${peso} ${tamano}px ${LETRA}`
    c.fillStyle = color
    for (const linea of partirLineas(texto, ANCHO - 180, (t) => c.measureText(t).width)) {
      c.fillText(linea, ANCHO / 2, y, ANCHO - 140)
      y += tamano * interlinea
    }
    return y
  }
  let y = escribir('¡Feliz cumpleaños!', 440, 88, '#F5A623', 800)
  y = escribir(nombre, y + 40, 76, '#FFFFFF', 700, 1.15)
  const [frase, cita] = versiculoPara(clave)
  y = escribir(`“${frase}”`, Math.max(y + 70, 820), 46, '#DBEAFE', 400, 1.4)
  escribir(cita, y + 14, 38, '#F5A623', 700)
  escribir('Conquistadores Pentecostales', ALTO - 90, 36, '#FFFFFF', 600)

  return new Promise((listo, fallar) => lienzo.toBlob((b) => (b ? listo(b) : fallar(new Error('No se pudo crear la imagen'))), 'image/png'))
}
