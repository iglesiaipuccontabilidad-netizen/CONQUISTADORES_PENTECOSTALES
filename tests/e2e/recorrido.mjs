// Todas las pantallas en un celular de 360 px, como administrador y como líder.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { iniciarEntorno, APP } from '../api/entorno.mjs'
import { ID } from '../api/mock-supabase.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const capturas = process.env.CAPTURAS
const entorno = await iniciarEntorno()
const browser = await chromium.launch()
const problemas = []
const LARGO = 'Maximiliano Alejandro Santamaría Buenaventura de los Ángeles'

const publicas = ['/', '/login', '/registro', '/recuperar-contrasena']
const panel = ['', '/jovenes', '/jovenes/nuevo', `/jovenes/${ID.j2}`, `/jovenes/${ID.j2}/editar`, '/grupos', '/grupos/nuevo',
  `/grupos/${ID.g1}`, `/grupos/${ID.g1}/editar`, '/cumpleanos', '/reportes', '/estadisticas', '/logs', '/usuarios', '/por-confirmar', '/configuracion']

async function revisar(page, quien, ruta) {
  await page.goto(APP + ruta, { waitUntil: 'networkidle' })
  await page.waitForTimeout(250)
  const ancho = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('main')?.scrollWidth ?? 0))
  if (ancho > 361) problemas.push(`${quien} ${ruta}: se sale de la pantalla (${ancho}px)`)
  const texto = await page.locator('body').innerText()
  if (/Application error|Algo salió mal|No se pudo cargar/i.test(texto)) problemas.push(`${quien} ${ruta}: muestra un error`)
  if (capturas) await page.screenshot({ path: `${capturas}/r-${quien}-${ruta.replace(/\W+/g, '_') || 'inicio'}.png` })
}

try {
  await fetch('http://127.0.0.1:54329/rest/v1/jovenes', {
    method: 'POST',
    body: JSON.stringify(Array.from({ length: 120 }, (_, i) => ({
      nombre_completo: i === 0 ? LARGO : i === 7 ? 'Karina López Gómez' : `Persona Número ${i}`,
      estado: 'activo', grupo_id: i < 40 ? ID.g1 : null, celular: '3001234567', fecha_nacimiento: `200${i % 9}-12-2${i % 9}`, created_at: '2026-12-01T10:00:00',
    }))),
  })
  for (const [quien, correo] of [['admin', 'adm@x.co'], ['lider', 'lid@x.co']]) {
    const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true })).newPage()
    page.on('pageerror', (e) => problemas.push(`${quien} ${page.url()}: ${e.message}`))
    page.setDefaultTimeout(8000)
    if (quien === 'admin') for (const ruta of publicas) await revisar(page, 'visitante', ruta)
    await page.goto(`${APP}/login`, { waitUntil: 'networkidle' })
    await page.locator('input[type=email]').fill(correo)
    await page.locator('input[type=password]').fill('Clave-segura-1')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.waitForURL(/dashboard/)
    for (const ruta of panel) await revisar(page, quien, `/dashboard${ruta}`)

    // Buscar en la lista de jóvenes y al agregar a un grupo: varias palabras en cualquier orden
    await page.goto(`${APP}/dashboard/jovenes`, { waitUntil: 'networkidle' })
    if (quien === 'admin') {
      await page.getByRole('searchbox').fill('gomez karina')
      await page.getByText('Karina López Gómez').first().waitFor().catch(() => problemas.push('admin: la lista de jóvenes no encuentra "gomez karina"'))
      await page.goto(`${APP}/dashboard/grupos/${ID.g2}`, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'Agregar' }).click()
      await page.getByRole('searchbox', { name: 'Buscar joven' }).fill('gomez karina')
      await page.getByRole('dialog').getByText('Karina López Gómez').waitFor().catch(() => problemas.push('admin: "Agregar" no encuentra "gomez karina"'))
    }
  }
  assert.deepEqual(problemas, [])
  console.log('RECORRIDO COMPLETO OK')
} finally {
  await browser.close()
  entorno.parar()
}
