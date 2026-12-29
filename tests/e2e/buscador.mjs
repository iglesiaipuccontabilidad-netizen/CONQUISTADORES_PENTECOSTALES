// Elegir personas desde el celular, con una lista larga como la real.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { iniciarEntorno, APP, estado } from '../api/entorno.mjs'
import { ID } from '../api/mock-supabase.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const capturas = process.env.CAPTURAS
const entorno = await iniciarEntorno()
const browser = await chromium.launch()
const errores = []
const rest = (ruta, cuerpo) => fetch(`http://127.0.0.1:54329/rest/v1/${ruta}`, { method: 'POST', body: JSON.stringify(cuerpo) })
const captura = (page, nombre) => capturas && page.screenshot({ path: `${capturas}/${nombre}.png` })
const grupo = async () => (await estado()).grupos.find((g) => g.id === ID.g1)

try {
  await rest('jovenes', Array.from({ length: 120 }, (_, i) => ({
    nombre_completo: i === 7 ? 'Karina López Gómez' : i === 8 ? 'Karina Ruiz' : `Persona Número ${i}`,
    estado: 'activo', grupo_id: null, celular: '3000000000', fecha_nacimiento: '2005-01-01', created_at: '2026-01-01',
  })))
  const karina = (await estado()).jovenes.find((j) => j.nombre_completo === 'Karina López Gómez')

  const contexto = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: capturas ? 2 : 1 })
  const page = await contexto.newPage()
  page.on('pageerror', (e) => errores.push(e.message))
  page.setDefaultTimeout(8000)
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle' })
  await page.locator('input[type=email]').fill('adm@x.co')
  await page.locator('input[type=password]').fill('Clave-segura-1')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL(/dashboard/)

  await page.goto(`${APP}/dashboard/grupos/${ID.g1}/editar`)
  // Muestra quién lidera hoy, con opciones claras
  await page.getByText('lid', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Cambiar líder' }).click()
  const buscar = page.getByRole('searchbox', { name: 'Buscar líder' })
  await buscar.fill('karina')
  const resultados = page.getByRole('list', { name: 'Personas' }).getByRole('button')
  await resultados.first().waitFor()
  assert.equal(await resultados.count(), 2)
  await captura(page, 'buscador-resultados')
  // Con el teclado abierto queda poco alto: el primer resultado debe verse
  await page.setViewportSize({ width: 360, height: 400 })
  await buscar.tap()
  await page.waitForTimeout(500)
  const caja = await resultados.first().boundingBox()
  assert.ok(caja.y + caja.height <= 400, `el primer resultado queda tapado (y=${caja.y})`)
  await page.setViewportSize({ width: 360, height: 780 })

  // Intro no guarda el formulario
  await buscar.press('Enter')
  await page.waitForTimeout(500)
  assert.match(page.url(), /editar$/)
  assert.equal((await grupo()).lider_id, ID.lid)

  // Guardar con una búsqueda sin elegir avisa en vez de guardar otra cosa
  await buscar.fill('kar')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.getByText('Toca un nombre de la lista para elegirlo').waitFor()
  assert.equal((await grupo()).lider_id, ID.lid)

  await buscar.fill('lopez karina')
  await resultados.filter({ hasText: 'Karina López Gómez' }).tap()
  await page.getByText('Karina López Gómez').waitFor()
  await captura(page, 'buscador-elegida')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.waitForURL(new RegExp(`${ID.g1}$`))
  assert.equal((await grupo()).lider_joven_id, karina.id)

  // Sin resultados se dice claramente, y se puede quitar al líder
  await page.goto(`${APP}/dashboard/grupos/${ID.g1}/editar`)
  await page.getByRole('button', { name: 'Cambiar líder' }).click()
  await buscar.fill('zzzz')
  await page.getByText('No encontramos a nadie con ese nombre').waitFor()
  await page.getByRole('button', { name: 'Cancelar cambio' }).click()
  await page.getByRole('button', { name: 'Quitar líder' }).click()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.waitForURL(new RegExp(`${ID.g1}$`))
  assert.equal((await grupo()).lider_joven_id, null)

  // El mismo buscador al crear una cuenta para un joven
  await page.goto(`${APP}/dashboard/usuarios`)
  await page.getByRole('button', { name: 'Crear usuario' }).click()
  await page.getByRole('searchbox', { name: 'Buscar joven registrado' }).fill('karina ruiz')
  await page.getByRole('list', { name: 'Personas' }).getByRole('button', { name: /Karina Ruiz/ }).tap()
  assert.equal(await page.getByLabel('Nombre', { exact: true }).inputValue(), 'Karina Ruiz')
  await captura(page, 'buscador-usuario')

  assert.deepEqual(errores, [])
  console.log('BUSCADOR OK')
} finally {
  await browser.close()
  entorno.parar()
}
