// Levanta el Supabase simulado y la app ya compilada contra él.
import { spawn } from 'node:child_process'
import { iniciarMock, PUERTO_MOCK } from './mock-supabase.mjs'

export const PUERTO_APP = 3100
export const APP = `http://localhost:${PUERTO_APP}`
const MOCK = `http://127.0.0.1:${PUERTO_MOCK}`

export async function iniciarEntorno() {
  const mock = await iniciarMock()
  const app = spawn('node_modules/.bin/next', ['start', '-p', String(PUERTO_APP)], {
    stdio: 'ignore',
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: MOCK, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-prueba', SUPABASE_SERVICE_ROLE_KEY: 'servicio-prueba', PUSH_SALIDA: `${MOCK}/__push` },
  })
  for (let i = 0; i < 100; i++) {
    if (await fetch(APP).then((r) => r.ok, () => false)) {
      return { parar: () => { app.kill(); mock.close() } }
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  app.kill(); mock.close()
  throw new Error('La app no arrancó; compílala con pnpm build:prueba')
}

export const estado = () => fetch(`${MOCK}/__estado`).then((r) => r.json())
export const reiniciar = () => fetch(`${MOCK}/__reiniciar`)
export const fallarEn = (en) => fetch(`${MOCK}/__fallar?en=${encodeURIComponent(en)}`)

export async function api(metodo, ruta, token, cuerpo) {
  const r = await fetch(APP + ruta, {
    method: metodo,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  return { status: r.status, body: await r.json().catch(() => null) }
}
