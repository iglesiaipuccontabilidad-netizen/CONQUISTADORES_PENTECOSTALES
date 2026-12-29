// Recorrido en Chromium contra la app compilada (pnpm build:prueba) y el Supabase simulado.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { iniciarEntorno, APP, estado } from '../api/entorno.mjs'
import { ID } from '../api/mock-supabase.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')
const capturas = process.env.CAPTURAS
const entorno = await iniciarEntorno()
const browser = await chromium.launch()
const errores = []

async function entrar(email, password, ancho = 1280) {
  const page = await (await browser.newContext({ viewport: { width: ancho, height: 900 }, deviceScaleFactor: capturas ? 2 : 1 })).newPage()
  page.on('pageerror', (e) => errores.push(e.message))
  page.setDefaultTimeout(10_000)
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle' })
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL(/dashboard|cambiar-contrasena/)
  return page
}
const captura = (page, nombre) => capturas && page.screenshot({ path: `${capturas}/${nombre}.png`, fullPage: true })

try {
  // Superadministrador: crea un líder y le genera otra contraseña
  const sup = await entrar('sup@x.co', 'Clave-segura-1')
  await sup.getByRole('link', { name: 'Usuarios' }).click()
  await sup.getByRole('button', { name: 'Crear usuario' }).click()
  await sup.getByLabel('Nombre').fill('Ana Ruiz')
  await sup.getByLabel('Correo').fill('ana@x.co')
  await sup.getByLabel('Rol').selectOption('lider')
  await sup.getByRole('button', { name: 'Crear', exact: true }).click()
  const clave = await sup.getByTestId('clave').innerText()
  assert.equal(clave.length, 12)
  assert.match(await sup.getByRole('link', { name: 'Enviar por WhatsApp' }).getAttribute('href'), /wa\.me\/\?text=/)
  await captura(sup, 'clave-temporal')
  await sup.getByRole('button', { name: 'Listo' }).click()
  await captura(sup, 'usuarios-escritorio')
  await sup.getByRole('button', { name: 'Editar a Ana Ruiz' }).click()
  await sup.getByRole('button', { name: 'Nueva contraseña' }).click()
  await sup.getByRole('button', { name: 'Sí, cambiarla' }).click()
  const otra = await sup.getByTestId('clave').innerText()
  assert.notEqual(otra, clave)
  await sup.getByRole('button', { name: 'Listo' }).click()

  // Quitar el rol a un líder con grupo exige elegir relevo
  await sup.getByRole('button', { name: 'Editar a lid2' }).click()
  await sup.getByLabel('Rol').selectOption('usuario')
  assert.equal(await sup.getByRole('button', { name: 'Guardar' }).isDisabled(), true)
  await captura(sup, 'editar-con-relevo')
  await sup.getByLabel('Jovenes B').selectOption(ID.lid)
  await sup.getByRole('button', { name: 'Guardar' }).click()
  await sup.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal((await estado()).grupos.find((g) => g.id === ID.g2).lider_id, ID.lid)

  // Un grupo cuyo líder es un joven registrado sin cuenta; luego se le da acceso
  await sup.goto(`${APP}/dashboard/grupos/nuevo`)
  await sup.getByLabel('Nombre del grupo').fill('Teatro')
  await sup.getByLabel('Buscar líder').fill('sin gru')
  await sup.getByRole('list', { name: 'Personas' }).getByRole('button', { name: /Sin Grupo/ }).click()
  await captura(sup, 'grupo-lider-joven')
  await sup.getByRole('button', { name: 'Crear grupo' }).click()
  await sup.getByText('Lidera Sin Grupo').waitFor()
  await captura(sup, 'grupo-detalle-sin-acceso')
  await sup.getByRole('link', { name: 'Dar acceso a la app' }).click()
  assert.equal(await sup.getByLabel('Nombre', { exact: true }).inputValue(), 'Sin Grupo')
  await sup.getByLabel('Correo').fill('joven@x.co')
  await sup.getByRole('button', { name: 'Crear', exact: true }).click()
  await sup.getByTestId('clave').waitFor()
  await sup.getByRole('button', { name: 'Listo' }).click()
  const teatro = (await estado()).grupos.find((g) => g.nombre === 'Teatro')
  assert.equal(teatro.lider_joven_id, null)
  assert.ok(teatro.lider_id)
  // La siguiente cuenta ya no queda ligada a ese joven
  await sup.getByRole('button', { name: 'Crear usuario' }).click()
  assert.equal(await sup.getByLabel('Nombre', { exact: true }).inputValue(), '')
  await sup.getByRole('button', { name: 'Cancelar' }).click()

  // Administrador del comité: no puede editar al superadmin ni a otros admins
  const adm = await entrar('adm@x.co', 'Clave-segura-1', 390)
  await adm.goto(`${APP}/dashboard/usuarios`)
  await adm.getByRole('button', { name: 'Editar a lid', exact: true }).waitFor()
  assert.equal(await adm.getByRole('button', { name: 'Editar a sup' }).count(), 0)
  assert.equal(await adm.getByRole('button', { name: 'Editar a baja' }).count(), 0)
  await captura(adm, 'usuarios-celular')

  // La líder nueva entra con la temporal y debe cambiarla
  const ana = await entrar('ana@x.co', otra, 390)
  await ana.waitForURL(/cambiar-contrasena/)
  await captura(ana, 'cambiar-contrasena')
  await ana.getByLabel('Contraseña nueva').fill('Mi-clave-nueva-9')
  await ana.getByLabel('Repite la contraseña').fill('Mi-clave-nueva-9')
  await ana.getByRole('button', { name: 'Guardar contraseña' }).click()
  await ana.waitForURL(/\/dashboard$/)
  await ana.goto(`${APP}/dashboard/usuarios`)
  await ana.getByText('Solo un administrador puede ver los usuarios').waitFor()

  // Un líder agrega a un joven sin grupo
  const lid = await entrar('lid@x.co', 'Clave-segura-1', 390)
  assert.equal(await lid.getByRole('link', { name: 'Usuarios' }).count(), 0)
  await lid.goto(`${APP}/dashboard/grupos/${ID.g1}`)
  await lid.getByRole('button', { name: 'Agregar' }).click()
  await lid.getByRole('dialog').getByText('Sin Grupo', { exact: true }).click()
  await captura(lid, 'lider-agrega')
  await lid.getByRole('button', { name: 'Agregar 1' }).click()
  await lid.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal((await estado()).jovenes.find((j) => j.id === ID.j1).grupo_id, ID.g1)

  assert.deepEqual(errores, [])
  console.log('RECORRIDO OK')
} finally {
  await browser.close()
  entorno.parar()
}
