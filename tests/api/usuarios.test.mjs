import { test, before, after, beforeEach, describe } from 'node:test'
import assert from 'node:assert/strict'
import { iniciarEntorno, api, estado, reiniciar, fallarEn } from './entorno.mjs'
import { ID, TOKEN } from './mock-supabase.mjs'

let entorno
before(async () => { entorno = await iniciarEntorno() })
after(() => entorno?.parar())
beforeEach(() => reiniciar())

const fila = async (tabla, id) => (await estado())[tabla].find((f) => f.id === id)
const nueva = { nombre: 'Ana Ruiz', email: 'ana@x.co', rol: 'lider' }

describe('listar y crear', () => {
  test('lider no lista ni crea', async () => {
    assert.equal((await api('GET', '/api/users?todos=1', TOKEN.lid)).status, 403)
    assert.equal((await api('POST', '/api/users', TOKEN.lid, nueva)).status, 403)
  })
  test('admin lista con grupos', async () => {
    const r = await api('GET', '/api/users?todos=1', TOKEN.adm)
    assert.equal(r.status, 200)
    assert.equal(r.body.data.find((u) => u.id === ID.lid).grupos.length, 1)
    assert.equal(r.body.data.find((u) => u.id === ID.sup).es_superadmin, true)
  })
  test('sin parámetros solo da líderes posibles', async () => {
    const r = await api('GET', '/api/users', TOKEN.adm)
    assert.ok(r.body.data.every((u) => ['admin', 'lider'].includes(u.rol)))
    assert.ok(!r.body.data.some((u) => u.id === ID.baja))
  })
  test('alta', async () => {
    const r = await api('POST', '/api/users', TOKEN.adm, nueva)
    assert.equal(r.status, 200)
    assert.equal(r.body.contrasena_temporal.length, 12)
    const db = await estado()
    assert.equal(db.users.find((u) => u.email === 'ana@x.co').rol, 'lider')
    assert.equal(db.users.find((u) => u.email === 'ana@x.co').nombre_completo, 'Ana Ruiz')
    assert.equal(db.auth.find((u) => u.email === 'ana@x.co').app_metadata.debe_cambiar_contrasena, true)
    assert.equal(db.actividad_usuarios.length, 1)
  })
  test('el administrador del comité no crea administradores; el superadmin sí', async () => {
    assert.equal((await api('POST', '/api/users', TOKEN.adm, { ...nueva, rol: 'admin' })).status, 403)
    assert.equal((await api('POST', '/api/users', TOKEN.sup, { ...nueva, rol: 'admin' })).status, 200)
  })
  test('correo repetido', async () => {
    const r = await api('POST', '/api/users', TOKEN.sup, { ...nueva, email: 'LID@x.co' })
    assert.equal(r.status, 400)
    assert.equal(r.body.error, 'Ya hay una cuenta con ese correo')
    assert.equal((await fila('users', ID.lid)).nombre_completo, 'lid')
  })
  test('falla al guardar la fila: no queda cuenta a medias', async () => {
    await fallarEn('POST users')
    assert.equal((await api('POST', '/api/users', TOKEN.adm, nueva)).status, 500)
    assert.ok(!(await estado()).auth.some((u) => u.email === 'ana@x.co'))
  })
})

describe('editar', () => {
  const patch = (quien, id, cuerpo) => api('PATCH', `/api/users/${id}`, quien, cuerpo)
  test('admin no se desactiva a sí mismo', async () => {
    assert.equal((await patch(TOKEN.adm, ID.adm, { estado: 'inactivo' })).status, 400)
  })
  test('el administrador del comité no toca al superadmin ni a otro admin', async () => {
    assert.equal((await patch(TOKEN.adm, ID.sup, { estado: 'inactivo' })).status, 403)
    assert.equal((await api('POST', `/api/users/${ID.sup}`, TOKEN.adm)).status, 403)
    assert.equal((await patch(TOKEN.adm, ID.baja, { estado: 'activo' })).status, 403)
    assert.equal((await fila('users', ID.sup)).estado, 'activo')
    assert.equal((await fila('users', ID.baja)).estado, 'inactivo')
  })
  test('el administrador del comité no sube un líder a admin', async () => {
    assert.equal((await patch(TOKEN.adm, ID.lid, { rol: 'admin' })).status, 403)
  })
  test('el superadmin desactiva a un admin', async () => {
    assert.equal((await patch(TOKEN.sup, ID.adm, { estado: 'inactivo' })).status, 200)
    assert.equal((await fila('users', ID.adm)).estado, 'inactivo')
  })
  test('quitar rol a un líder sin relevo', async () => {
    assert.equal((await patch(TOKEN.adm, ID.lid, { rol: 'usuario' })).status, 400)
    assert.equal((await fila('grupos', ID.g1)).lider_id, ID.lid)
    assert.equal((await fila('users', ID.lid)).rol, 'lider')
  })
  test('con relevo', async () => {
    assert.equal((await patch(TOKEN.adm, ID.lid, { rol: 'usuario', traspasos: { [ID.g1]: ID.lid2 } })).status, 200)
    assert.equal((await fila('grupos', ID.g1)).lider_id, ID.lid2)
    assert.equal((await fila('users', ID.lid)).rol, 'usuario')
  })
  test('el relevo debe ser un líder o admin activo', async () => {
    assert.equal((await patch(TOKEN.adm, ID.lid, { estado: 'inactivo', traspasos: { [ID.g1]: ID.baja } })).status, 400)
    assert.equal((await fila('grupos', ID.g1)).lider_id, ID.lid)
  })
  test('relevo con un grupo del mismo nombre: no cambia nada', async () => {
    await fetch(`http://127.0.0.1:54329/rest/v1/grupos?id=eq.${ID.g2}`, { method: 'PATCH', body: JSON.stringify({ nombre: 'Jovenes A' }) })
    const r = await patch(TOKEN.adm, ID.lid, { estado: 'inactivo', traspasos: { [ID.g1]: ID.lid2 } })
    assert.equal(r.status, 400)
    assert.equal(r.body.error, 'Ese líder ya tiene un grupo con el mismo nombre')
    assert.equal((await fila('users', ID.lid)).estado, 'activo')
  })
  test('asignar grupo', async () => {
    assert.equal((await patch(TOKEN.adm, ID.lid, { grupos: [ID.g2] })).status, 200)
    assert.equal((await fila('grupos', ID.g2)).lider_id, ID.lid)
  })
  test('no se asigna grupo a una cuenta sin permisos', async () => {
    assert.equal((await patch(TOKEN.adm, ID.lid, { rol: 'usuario', traspasos: { [ID.g1]: ID.lid2 }, grupos: [ID.g2] })).status, 400)
  })
  test('nueva contraseña temporal', async () => {
    const r = await api('POST', `/api/users/${ID.lid}`, TOKEN.adm)
    assert.equal(r.status, 200)
    assert.equal(r.body.contrasena_temporal.length, 12)
    assert.equal((await estado()).auth.find((u) => u.id === ID.lid).app_metadata.debe_cambiar_contrasena, true)
  })
})

describe('contraseña temporal', () => {
  const temporal = async () => (await api('POST', `/api/users/${ID.lid}`, TOKEN.adm)).body.contrasena_temporal
  const cambiar = (password) => api('POST', '/api/users/me/contrasena', TOKEN.lid, { password })
  test('con la marca no se leen jóvenes y /me la informa', async () => {
    await temporal()
    assert.equal((await api('GET', '/api/jovenes', TOKEN.lid)).status, 403)
    assert.equal((await api('GET', '/api/users/me', TOKEN.lid)).body.data.debe_cambiar_contrasena, true)
  })
  test('rechaza corta o igual a la temporal', async () => {
    const clave = await temporal()
    assert.equal((await cambiar('corta')).status, 400)
    assert.equal((await cambiar(clave)).status, 400)
  })
  test('al cambiarla vuelve a entrar', async () => {
    await temporal()
    assert.equal((await cambiar('Mi-clave-nueva-9')).status, 200)
    assert.equal((await api('GET', '/api/jovenes', TOKEN.lid)).status, 200)
    assert.equal((await api('GET', '/api/users/me', TOKEN.lid)).body.data.debe_cambiar_contrasena, false)
  })
  test('sin marca no se usa esta ruta', async () => {
    assert.equal((await cambiar('Mi-clave-nueva-9')).status, 400)
  })
})

describe('líder agrega jóvenes', () => {
  const agregar = (quien, grupo, joven_ids) => api('POST', `/api/grupos/${grupo}/jovenes`, quien, { joven_ids })
  test('sin-grupo solo trae id y nombre', async () => {
    const r = await api('GET', '/api/jovenes/sin-grupo', TOKEN.lid)
    assert.equal(r.status, 200)
    assert.deepEqual(r.body.data.map((j) => Object.keys(j).sort()), [['id', 'nombre_completo']])
  })
  test('líder de otro grupo', async () => {
    assert.equal((await agregar(TOKEN.lid2, ID.g1, [ID.j1])).status, 403)
  })
  test('agrega uno sin grupo y no le quita a otro líder', async () => {
    const r = await agregar(TOKEN.lid, ID.g1, [ID.j1, ID.j3])
    assert.equal(r.status, 200)
    assert.deepEqual(r.body.agregados, [ID.j1])
    assert.deepEqual(r.body.rechazados, [ID.j3])
    assert.equal((await fila('jovenes', ID.j3)).grupo_id, ID.g2)
  })
  test('uno ya tomado por otro líder', async () => {
    await agregar(TOKEN.lid2, ID.g2, [ID.j1])
    assert.deepEqual((await agregar(TOKEN.lid, ID.g1, [ID.j1])).body.rechazados, [ID.j1])
  })
  test('el admin mueve a cualquiera', async () => {
    assert.deepEqual((await agregar(TOKEN.adm, ID.g1, [ID.j3])).body.agregados, [ID.j3])
  })
})
