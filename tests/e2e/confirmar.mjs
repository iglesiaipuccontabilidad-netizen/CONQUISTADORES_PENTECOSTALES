// Enlace público → por confirmar → aprobar; compartir el enlace y tarjeta de cumpleaños.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { iniciarEntorno, APP, estado } from '../api/entorno.mjs'
import { ID } from '../api/mock-supabase.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const capturas = process.env.CAPTURAS
const entorno = await iniciarEntorno()
const browser = await chromium.launch()
const errores = []
const celular = () => browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, acceptDownloads: true, deviceScaleFactor: capturas ? 2 : 1 })
const captura = (page, nombre) => capturas && page.screenshot({ path: `${capturas}/${nombre}.png` })
const nueva = async () => {
  const page = await (await celular()).newPage()
  page.on('pageerror', (e) => errores.push(e.message))
  page.setDefaultTimeout(8000)
  return page
}

async function enviarRegistro(nombre, numero, fecha = '2005-01-01') {
  const page = await nueva()
  await page.goto(`${APP}/registro`, { waitUntil: 'networkidle' })
  await page.getByLabel('Nombre completo').fill(nombre)
  await page.getByLabel('Fecha de nacimiento').fill(fecha)
  await page.getByLabel('Celular').fill(numero)
  await page.getByText('Bautizado', { exact: true }).click()
  await page.getByRole('checkbox', { name: /Autorizo/ }).click()
  await page.getByRole('button', { name: 'Enviar mis datos' }).click()
  await page.getByText('Recibimos tus datos').waitFor()
  await captura(page, 'registro-enviado')
}

try {
  // Hoy cumple años alguien, para probar la tarjeta
  const hoy = new Intl.DateTimeFormat('en-CA').format(new Date())
  await fetch(`http://127.0.0.1:54329/rest/v1/jovenes?id=eq.${ID.j2}`, { method: 'PATCH', body: JSON.stringify({ fecha_nacimiento: `2005${hoy.slice(4)}` }) })

  await enviarRegistro('Nueva Persona', '3112223333')
  await enviarRegistro('De Dos', '3009998888')

  const adm = await nueva()
  await adm.goto(`${APP}/login`, { waitUntil: 'networkidle' })
  await adm.locator('input[type=email]').fill('adm@x.co')
  await adm.locator('input[type=password]').fill('Clave-segura-1')
  await adm.getByRole('button', { name: 'Entrar' }).click()
  await adm.waitForURL(/dashboard/)
  await adm.getByRole('link', { name: /2 por confirmar/ }).click()
  await adm.getByRole('heading', { name: 'Nueva Persona' }).waitFor()
  await adm.getByText('300 000 0000 → 300 999 8888').waitFor()
  await captura(adm, 'por-confirmar')
  const enlace = await adm.getByRole('link', { name: 'Enviar por WhatsApp' }).getAttribute('href')
  assert.match(decodeURIComponent(enlace), /\/registro/)

  await adm.getByRole('button', { name: 'Aprobar a Nueva Persona' }).click()
  await adm.getByRole('heading', { name: 'Nueva Persona' }).waitFor({ state: 'detached' })
  assert.ok((await estado()).jovenes.some((j) => j.nombre_completo === 'Nueva Persona'))

  await adm.getByRole('button', { name: 'Rechazar a De Dos' }).click()
  await adm.getByRole('button', { name: 'Sí, rechazar' }).click()
  await adm.getByText('No hay nada por confirmar').waitFor()
  assert.equal((await estado()).jovenes.find((j) => j.id === ID.j3).celular, '3000000000')

  // Desde el panel el registro entra directo
  await adm.goto(`${APP}/dashboard/jovenes/nuevo`, { waitUntil: 'networkidle' })
  await adm.getByLabel('Nombre completo').fill('Directo Panel')
  await adm.getByLabel('Fecha de nacimiento').fill('2005-02-02')
  await adm.getByLabel('Celular').fill('3112224444')
  await adm.getByRole('checkbox', { name: /autoriz/i }).click()
  await adm.getByRole('button', { name: /Guardar|Registrar/ }).last().click()
  await adm.waitForURL(/dashboard\/jovenes$/)
  assert.ok((await estado()).jovenes.some((j) => j.nombre_completo === 'Directo Panel'))

  // Escribió su nombre distinto y cambió de celular: el admin dice quién es
  await enviarRegistro('Grupo Sin', '3116667777', '2004-04-04')
  await adm.goto(`${APP}/dashboard/por-confirmar`, { waitUntil: 'networkidle' })
  await adm.getByText('¿Será alguien que ya tenemos?').waitFor()
  await adm.getByRole('button', { name: 'Es Sin Grupo' }).click()
  await adm.getByText('Actualiza los datos de Sin Grupo').waitFor()
  await adm.getByRole('checkbox', { name: 'Conservar el nombre que ya teníamos' }).check()
  await captura(adm, 'es-esta-persona')
  await adm.getByRole('button', { name: 'Aprobar a Grupo Sin' }).click()
  await adm.getByText('No hay nada por confirmar').waitFor()
  const corregido = (await estado()).jovenes.find((j) => j.id === ID.j1)
  assert.equal(corregido.nombre_completo, 'Sin Grupo')
  assert.equal(corregido.celular, '3116667777')

  // La tarjeta también se crea desde Inicio
  await adm.goto(`${APP}/dashboard`, { waitUntil: 'networkidle' })
  await adm.getByRole('button', { name: 'Tarjeta de De Uno' }).click()
  await adm.getByRole('img', { name: 'Tarjeta de cumpleaños de De Uno' }).waitFor()
  await adm.keyboard.press('Escape')
  await adm.getByRole('dialog').waitFor({ state: 'hidden' })
  await captura(adm, 'inicio-cumple')

  // Tarjeta de cumpleaños
  await adm.goto(`${APP}/dashboard/cumpleanos`, { waitUntil: 'networkidle' })
  await adm.getByRole('button', { name: 'Tarjeta de De Uno' }).first().click()
  const imagen = adm.getByRole('img', { name: 'Tarjeta de cumpleaños de De Uno' })
  await imagen.waitFor()
  await adm.waitForFunction(() => document.querySelector('img[alt^="Tarjeta"]')?.naturalWidth === 1080)
  await captura(adm, 'tarjeta')
  const [descarga] = await Promise.all([adm.waitForEvent('download'), adm.getByRole('link', { name: 'Descargar' }).click()])
  assert.match(descarga.suggestedFilename(), /\.png$/)
  if (capturas) await descarga.saveAs(`${capturas}/tarjeta-descargada.png`)

  assert.deepEqual(errores, [])
  console.log('CONFIRMAR OK')
} finally {
  await browser.close()
  entorno.parar()
}
