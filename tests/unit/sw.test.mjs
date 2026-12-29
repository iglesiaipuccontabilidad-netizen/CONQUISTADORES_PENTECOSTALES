import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

/** Carga public/sw.js con un `self` falso y devuelve cómo disparar sus eventos. */
function cargar(ventanas = []) {
  const manejadores = {}, mostradas = [], abiertas = []
  const self = {
    addEventListener: (tipo, f) => { manejadores[tipo] = f },
    registration: { showNotification: async (titulo, opciones) => { mostradas.push({ titulo, ...opciones }) } },
    clients: { matchAll: async () => ventanas, openWindow: async (url) => { abiertas.push(url) } },
    location: { origin: 'https://app.test' },
  }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, URL, caches: {}, fetch: () => {} })
  const disparar = async (tipo, extra) => {
    let espera
    manejadores[tipo]({ waitUntil: (p) => { espera = p }, ...extra })
    await espera
  }
  return { disparar, mostradas, abiertas }
}

test('muestra el aviso que llega', async () => {
  const sw = cargar()
  await sw.disparar('push', { data: { json: () => ({ titulo: 'T', cuerpo: 'C', url: '/dashboard/cumpleanos' }) } })
  assert.equal(sw.mostradas[0].titulo, 'T')
  assert.equal(sw.mostradas[0].body, 'C')
  assert.equal(sw.mostradas[0].data.url, '/dashboard/cumpleanos')
  // El icono pequeño debe ser la silueta, y los avisos del mismo tipo no se apilan
  assert.equal(sw.mostradas[0].badge, '/badge.png')
  assert.equal(sw.mostradas[0].tag, '/dashboard/cumpleanos')
  assert.equal(sw.mostradas[0].renotify, true)
})
test('al tocarlo abre la app, y nunca otro sitio', async () => {
  for (const [url, esperada] of [['/dashboard/cumpleanos', 'https://app.test/dashboard/cumpleanos'], ['https://malo.test/x', 'https://app.test/dashboard']]) {
    const sw = cargar()
    await sw.disparar('notificationclick', { notification: { data: { url }, close() {} } })
    assert.deepEqual(sw.abiertas, [esperada])
  }
})
