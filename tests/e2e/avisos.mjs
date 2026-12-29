// Activar, probar y desactivar notificaciones. Las APIs de push del navegador se
// simulan: un Chromium sin pantalla no tiene servicio de notificaciones.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { iniciarEntorno, APP, estado } from '../api/entorno.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const capturas = process.env.CAPTURAS
const entorno = await iniciarEntorno()
const browser = await chromium.launch()
const errores = []

const simular = () => {
  let sub = null
  const crear = () => ({
    endpoint: 'https://fcm.googleapis.com/fcm/send/celular',
    toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'BKxk', auth: 'abc' } } },
    async unsubscribe() { sub = null; localStorage.removeItem('sim-sub'); return true },
  })
  if (localStorage.getItem('sim-sub')) sub = crear()
  window.PushManager.prototype.getSubscription = async () => sub
  window.PushManager.prototype.subscribe = async () => { sub = crear(); localStorage.setItem('sim-sub', '1'); return sub }
  let permiso = localStorage.getItem('sim-permiso') || 'default'
  Object.defineProperty(Notification, 'permission', { get: () => permiso })
  Notification.requestPermission = async () => { permiso = 'granted'; localStorage.setItem('sim-permiso', permiso); return permiso }
}

try {
  const contexto = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: capturas ? 2 : 1 })
  await contexto.addInitScript(simular)
  const page = await contexto.newPage()
  page.on('pageerror', (e) => errores.push(e.message))
  page.setDefaultTimeout(8000)
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle' })
  await page.locator('input[type=email]').fill('lid@x.co')
  await page.locator('input[type=password]').fill('Clave-segura-1')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL(/dashboard/)

  // Al abrir, la app pide activarlas
  const ventana = page.getByRole('dialog', { name: 'Activa las notificaciones' })
  await ventana.waitFor()
  if (capturas) await page.screenshot({ path: `${capturas}/avisos-pedir.png` })
  await ventana.getByRole('button', { name: 'Más tarde' }).click()
  await page.getByText('Recibe los cumpleaños en este celular').waitFor()
  // El mismo día no vuelve a salir la ventana; al siguiente sí
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByText('Recibe los cumpleaños en este celular').waitFor()
  assert.equal(await ventana.count(), 0)
  await page.evaluate(() => localStorage.setItem('avisos-recordar', '2000-01-01'))
  await page.reload({ waitUntil: 'networkidle' })
  await ventana.getByRole('button', { name: 'Activar' }).click()
  await ventana.waitFor({ state: 'hidden' })
  await page.getByText('Recibe los cumpleaños en este celular').waitFor({ state: 'hidden' })
  assert.equal((await estado()).push_suscripciones.length, 1)

  await page.goto(`${APP}/dashboard/configuracion`)
  await page.getByText('Activadas en este dispositivo').waitFor()
  await page.getByRole('button', { name: 'Enviar prueba' }).click()
  await page.getByText('Prueba enviada').waitFor()
  if (capturas) await page.screenshot({ path: `${capturas}/avisos-ajustes.png` })
  await page.getByRole('button', { name: 'Desactivar' }).click()
  await page.getByRole('button', { name: 'Activar notificaciones' }).waitFor()
  assert.equal((await estado()).push_suscripciones.length, 0)

  // Al cerrar sesión el celular deja de recibir avisos de esa cuenta
  await page.getByRole('button', { name: 'Activar notificaciones' }).click()
  await page.getByText('Activadas en este dispositivo').waitFor()
  await page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.waitForURL((u) => !u.pathname.startsWith("/dashboard"))
  assert.equal((await estado()).push_suscripciones.length, 0)

  // Si las bloqueó, Inicio explica cómo volver a permitirlas
  const bloqueado = await browser.newContext({ viewport: { width: 360, height: 780 } })
  await bloqueado.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => 'denied' }))
  const otra = await bloqueado.newPage()
  otra.setDefaultTimeout(8000)
  await otra.goto(`${APP}/login`, { waitUntil: 'networkidle' })
  await otra.locator('input[type=email]').fill('adm@x.co')
  await otra.locator('input[type=password]').fill('Clave-segura-1')
  await otra.getByRole('button', { name: 'Entrar' }).click()
  await otra.getByText('Las notificaciones están bloqueadas').waitFor()

  assert.deepEqual(errores, [])
  console.log('AVISOS OK')
} finally {
  await browser.close()
  entorno.parar()
}
