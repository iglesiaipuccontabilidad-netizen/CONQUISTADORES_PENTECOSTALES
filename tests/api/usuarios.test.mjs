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

describe('grupos y sus líderes', () => {
  const crear = (quien, cuerpo) => api('POST', '/api/grupos', quien, cuerpo)
  const grupo = async (nombre) => (await estado()).grupos.find((g) => g.nombre === nombre)

  test('crear un grupo con líder con cuenta', async () => {
    assert.equal((await crear(TOKEN.adm, { nombre: 'Alabanza', lider_id: ID.lid })).status, 200)
    const g = await grupo('Alabanza')
    assert.equal(g.lider_id, ID.lid)
    assert.equal(g.created_by, ID.adm)
  })
  test('crear un grupo sin líder', async () => {
    assert.equal((await crear(TOKEN.adm, { nombre: 'Danza' })).status, 200)
    const g = await grupo('Danza')
    assert.equal(g.lider_id ?? null, null)
    assert.equal(g.lider_joven_id ?? null, null)
  })
  test('cualquier joven registrado puede ser líder, sin cuenta', async () => {
    assert.equal((await crear(TOKEN.adm, { nombre: 'Teatro', lider_joven_id: ID.j1 })).status, 200)
    assert.equal((await grupo('Teatro')).lider_joven_id, ID.j1)
    const lista = await api('GET', '/api/grupos', TOKEN.adm)
    const g = lista.body.data.find((x) => x.nombre === 'Teatro')
    assert.equal(g.lider.nombre_completo, 'Sin Grupo')
    assert.equal(g.lider.sin_acceso, true)
    const detalle = await api('GET', `/api/grupos/${g.id}`, TOKEN.adm)
    assert.equal(detalle.body.data.lider.nombre_completo, 'Sin Grupo')
  })
  test('rechaza líder doble, joven inexistente y nombre repetido', async () => {
    assert.equal((await crear(TOKEN.adm, { nombre: 'Uno', lider_id: ID.lid, lider_joven_id: ID.j1 })).status, 400)
    assert.equal((await crear(TOKEN.adm, { nombre: 'Dos', lider_joven_id: '20000000-0000-4000-8000-0000000000ff' })).status, 400)
    const repetido = await crear(TOKEN.adm, { nombre: 'jovenes a' })
    assert.equal(repetido.status, 400)
    assert.equal(repetido.body.error, 'Ya existe un grupo con ese nombre')
  })
  test('cambiar de líder con cuenta a joven y a ninguno', async () => {
    const put = (cuerpo) => api('PUT', `/api/grupos/${ID.g1}`, TOKEN.adm, cuerpo)
    assert.equal((await put({ lider_joven_id: ID.j2 })).status, 200)
    assert.deepEqual([(await fila('grupos', ID.g1)).lider_id, (await fila('grupos', ID.g1)).lider_joven_id], [null, ID.j2])
    assert.equal((await put({ lider_id: null, lider_joven_id: null })).status, 200)
    assert.equal((await fila('grupos', ID.g1)).lider_joven_id, null)
  })
  test('un líder de grupo no cambia quién lidera', async () => {
    await api('PUT', `/api/grupos/${ID.g1}`, TOKEN.lid, { nombre: 'Otro nombre', lider_joven_id: ID.j2 })
    assert.equal((await fila('grupos', ID.g1)).lider_id, ID.lid)
  })
  test('dar acceso a un joven líder le pasa sus grupos', async () => {
    await crear(TOKEN.adm, { nombre: 'Teatro', lider_joven_id: ID.j1 })
    const r = await api('POST', '/api/users', TOKEN.adm, { ...nueva, joven_id: ID.j1 })
    assert.equal(r.status, 200)
    const g = await grupo('Teatro')
    assert.equal(g.lider_id, r.body.data.id)
    assert.equal(g.lider_joven_id, null)
    assert.equal((await fila('users', r.body.data.id)).joven_id, ID.j1)
    const otra = await api('POST', '/api/users', TOKEN.adm, { ...nueva, email: 'otra@x.co', joven_id: ID.j1 })
    assert.equal(otra.status, 400)
    assert.equal(otra.body.error, 'Esa persona ya tiene una cuenta')
  })
  test('elegir como líder a un joven que ya tiene cuenta usa su cuenta', async () => {
    const r = await api('POST', '/api/users', TOKEN.adm, { ...nueva, joven_id: ID.j1 })
    await crear(TOKEN.adm, { nombre: 'Coro', lider_joven_id: ID.j1 })
    assert.equal((await grupo('Coro')).lider_id, r.body.data.id)
  })
})

describe('editar jóvenes', () => {
  test('no se puede poner el nombre de otro joven', async () => {
    const r = await api('PUT', `/api/jovenes/${ID.j2}`, TOKEN.adm, { nombre_completo: 'sin grupo' })
    assert.equal(r.status, 400)
  })
})

describe('casos límite de líderes', () => {
  const crear = (cuerpo) => api('POST', '/api/grupos', TOKEN.adm, cuerpo)
  const mock = (metodo, ruta, cuerpo) => fetch(`http://127.0.0.1:54329/rest/v1/${ruta}`, { method: metodo, body: JSON.stringify(cuerpo) })
  const grupos = async () => (await estado()).grupos

  test('al eliminar un joven que lidera, el grupo queda sin líder', async () => {
    await crear({ nombre: 'Teatro', lider_joven_id: ID.j1 })
    assert.equal((await api('DELETE', `/api/jovenes/${ID.j1}`, TOKEN.adm)).status, 200)
    assert.equal((await grupos()).find((g) => g.nombre === 'Teatro').lider_joven_id, null)
  })
  test('dar acceso ignora los grupos ya eliminados con el mismo nombre', async () => {
    await mock('POST', 'grupos', { nombre: 'Teatro', estado: 'inactivo', lider_joven_id: ID.j1, created_by: ID.adm })
    await crear({ nombre: 'Teatro', lider_joven_id: ID.j1 })
    const r = await api('POST', '/api/users', TOKEN.adm, { ...nueva, joven_id: ID.j1 })
    assert.equal(r.status, 200)
    assert.equal(r.body.aviso, undefined)
    assert.equal((await grupos()).find((g) => g.estado === 'activo' && g.nombre === 'Teatro').lider_id, r.body.data.id)
  })
  test('si los grupos no se pueden pasar a la cuenta, avisa', async () => {
    await crear({ nombre: 'Teatro', lider_joven_id: ID.j1 })
    await fallarEn('PATCH grupos')
    const r = await api('POST', '/api/users', TOKEN.adm, { ...nueva, joven_id: ID.j1 })
    assert.equal(r.status, 200)
    assert.match(r.body.aviso, /grupo/)
  })
  test('editar sin cambiar el nombre no exige que sea único', async () => {
    await mock('PATCH', `grupos?id=eq.${ID.g2}`, { nombre: 'Jovenes A' })
    const r = await api('PUT', `/api/grupos/${ID.g1}`, TOKEN.adm, { nombre: 'Jovenes A', descripcion: 'x' })
    assert.equal(r.status, 200)
  })
  test('joven con cuenta desactivada: pide reactivarla', async () => {
    const id = (await api('POST', '/api/users', TOKEN.adm, { ...nueva, joven_id: ID.j1 })).body.data.id
    await api('PATCH', `/api/users/${id}`, TOKEN.adm, { estado: 'inactivo' })
    const r = await crear({ nombre: 'Coro', lider_joven_id: ID.j1 })
    assert.equal(r.status, 400)
    assert.match(r.body.error, /desactivada/)
  })
})

describe('notificaciones', () => {
  const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'BKxk', auth: 'abc' } })
  const activar = (quien, n) => api('POST', '/api/notificaciones', quien, sub(n))
  const cron = (secreto) => api('POST', '/api/cron/notificaciones', secreto)

  test('solo administradores y líderes pueden activarlas', async () => {
    assert.equal((await api('GET', '/api/notificaciones', TOKEN.lid)).body.clave_publica, 'clave-publica-prueba')
    assert.equal((await activar(TOKEN.lid, 'a')).status, 200)
    assert.equal((await activar('malo', 'b')).status, 401)
  })
  test('rechaza direcciones que no son de un navegador', async () => {
    const r = await api('POST', '/api/notificaciones', TOKEN.lid, { endpoint: 'https://atacante.example/x', keys: { p256dh: 'a', auth: 'b' } })
    assert.equal(r.status, 400)
  })
  test('el mismo celular pasa a la persona que inició sesión', async () => {
    await activar(TOKEN.lid, 'cel')
    await activar(TOKEN.adm, 'cel')
    const filas = (await estado()).push_suscripciones
    assert.deepEqual(filas.map((f) => f.usuario_id), [ID.adm])
  })
  test('solo se desactiva la propia', async () => {
    await activar(TOKEN.lid, 'cel')
    await api('DELETE', '/api/notificaciones', TOKEN.adm, { endpoint: sub('cel').endpoint })
    assert.equal((await estado()).push_suscripciones.length, 1)
    await api('DELETE', '/api/notificaciones', TOKEN.lid, { endpoint: sub('cel').endpoint })
    assert.equal((await estado()).push_suscripciones.length, 0)
  })
  test('el envío diario exige el secreto, llega a quien corresponde y no se repite', async () => {
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
    await fetch(`http://127.0.0.1:54329/rest/v1/jovenes?id=eq.${ID.j2}`, { method: 'PATCH', body: JSON.stringify({ fecha_nacimiento: `2008${hoy.slice(4)}` }) })
    await activar(TOKEN.adm, 'adm'); await activar(TOKEN.lid, 'lid'); await activar(TOKEN.lid2, 'lid2'); await activar(TOKEN.baja.replace('tok', 'tok'), 'baja')
    assert.equal((await cron('otro-secreto')).status, 401)
    const r = await cron('secreto-prueba')
    assert.equal(r.status, 200)
    assert.equal(r.body.enviados, 2)
    const enviados = await fetch('http://127.0.0.1:54329/__push').then((x) => x.json())
    assert.deepEqual(enviados.map((e) => e.endpoint.split('/').pop()).sort(), ['adm', 'lid'])
    assert.match(enviados[0].aviso.cuerpo, /De Uno/)
    assert.equal((await cron('secreto-prueba')).body.enviados, 0)
  })
  test('una suscripción vencida se borra', async () => {
    await activar(TOKEN.lid, 'vencida')
    const r = await api('POST', '/api/notificaciones/prueba', TOKEN.lid)
    assert.equal(r.status, 200)
    assert.equal(r.body.enviados, 0)
    assert.equal((await estado()).push_suscripciones.length, 0)
  })
  test('un registro nuevo avisa a los administradores', async () => {
    await activar(TOKEN.adm, 'adm'); await activar(TOKEN.lid, 'lid')
    await api('POST', '/api/joven/registro', 'x', { nombre_completo: 'Nueva Persona', fecha_nacimiento: '2005-01-01', celular: '3112223333', consentimiento_datos_personales: true })
    await new Promise((r) => setTimeout(r, 800))
    const enviados = await fetch('http://127.0.0.1:54329/__push').then((x) => x.json())
    assert.deepEqual(enviados.map((e) => e.endpoint.split('/').pop()), ['adm'])
    assert.match(enviados[0].aviso.cuerpo, /Nueva Persona/)
    assert.equal(enviados[0].aviso.url, '/dashboard/por-confirmar')
  })
})

describe('enlace público: queda por confirmar', () => {
  const datos = { nombre_completo: 'Nueva Persona', fecha_nacimiento: '2005-01-01', celular: '3112223333', bautizado: true, consentimiento_datos_personales: true }
  const enviar = (cuerpo = datos) => api('POST', '/api/joven/registro', 'x', cuerpo)
  const pendientes = async () => (await api('GET', '/api/solicitudes', TOKEN.adm)).body.data
  const resolver = (id, accion, quien = TOKEN.adm) => api('POST', `/api/solicitudes/${id}`, quien, { accion })
  const jovenes = async () => (await estado()).jovenes

  test('no crea el joven ni revela nada, y queda pendiente', async () => {
    const antes = (await jovenes()).length
    const r = await enviar()
    assert.equal(r.status, 200)
    assert.deepEqual(Object.keys(r.body).sort(), ['message', 'status'])
    assert.equal((await jovenes()).length, antes)
    const lista = await pendientes()
    assert.equal(lista.length, 1)
    assert.equal(lista[0].tipo, 'registro')
  })
  test('enviar dos veces no duplica', async () => {
    await enviar(); await enviar({ ...datos, sellado: true })
    const lista = await pendientes()
    assert.equal(lista.length, 1)
    assert.equal(lista[0].datos.sellado, true)
  })
  test('quien ya está registrado queda como actualización, sin cambiar nada todavía', async () => {
    const r = await enviar({ ...datos, nombre_completo: 'de uno', celular: '3009998888' })
    assert.equal(r.status, 200)
    const [s] = await pendientes()
    assert.equal(s.tipo, 'actualizacion')
    assert.equal(s.actual.nombre_completo, 'De Uno')
    assert.equal((await fila('jovenes', ID.j2)).celular, '3000000000')
  })
  test('aprobar una actualización cambia los datos y no quita el grupo', async () => {
    await enviar({ ...datos, nombre_completo: 'De Uno', celular: '3009998888' })
    const [s] = await pendientes()
    assert.equal((await resolver(s.id, 'aprobar')).status, 200)
    const j = await fila('jovenes', ID.j2)
    assert.equal(j.celular, '3009998888')
    assert.equal(j.grupo_id, ID.g1)
    assert.equal(j.consentimiento_datos_personales, true)
    assert.equal((await pendientes()).length, 0)
  })
  test('aprobar un registro crea el joven una sola vez', async () => {
    await enviar()
    const [s] = await pendientes()
    assert.equal((await resolver(s.id, 'aprobar')).status, 200)
    assert.equal((await resolver(s.id, 'aprobar')).status, 409)
    assert.equal((await jovenes()).filter((j) => j.nombre_completo === 'Nueva Persona').length, 1)
  })
  test('rechazar no toca nada', async () => {
    await enviar()
    const [s] = await pendientes()
    assert.equal((await resolver(s.id, 'rechazar')).status, 200)
    assert.ok(!(await jovenes()).some((j) => j.nombre_completo === 'Nueva Persona'))
    assert.equal((await pendientes()).length, 0)
  })
  test('si falla al aplicar, sigue pendiente', async () => {
    await enviar()
    const [s] = await pendientes()
    await fallarEn('POST jovenes')
    assert.equal((await resolver(s.id, 'aprobar')).status, 500)
    await fallarEn('')
    assert.equal((await pendientes()).length, 1)
  })
  test('solo los administradores ven y resuelven', async () => {
    await enviar()
    const [s] = await pendientes()
    assert.equal((await api('GET', '/api/solicitudes', TOKEN.lid)).status, 403)
    assert.equal((await resolver(s.id, 'aprobar', TOKEN.lid)).status, 403)
    assert.equal((await api('GET', '/api/solicitudes', 'x')).status, 401)
  })
})

describe('registro desde el panel: entra directo', () => {
  const datos = { nombre_completo: 'Directo Panel', fecha_nacimiento: '2005-01-01', celular: '3112224444', consentimiento_datos_personales: true }
  const crear = (quien, cuerpo = datos) => api('POST', '/api/jovenes', quien, cuerpo)
  test('admin crea de una vez', async () => {
    assert.equal((await crear(TOKEN.adm)).status, 200)
    assert.ok((await estado()).jovenes.some((j) => j.nombre_completo === 'Directo Panel'))
  })
  test('líder solo en sus grupos', async () => {
    assert.equal((await crear(TOKEN.lid, { ...datos, grupo_id: ID.g2 })).status, 403)
    assert.equal((await crear(TOKEN.lid, { ...datos, grupo_id: ID.g1 })).status, 200)
  })
  test('sin sesión no', async () => {
    assert.equal((await crear('x')).status, 401)
  })
  test('rechaza repetidos como antes', async () => {
    assert.equal((await crear(TOKEN.adm, { ...datos, nombre_completo: 'De Uno' })).status, 400)
  })
})

test('si un líder registra a alguien, se avisa a los administradores', async () => {
  await api('POST', '/api/notificaciones', TOKEN.adm, { endpoint: 'https://fcm.googleapis.com/fcm/send/adm', keys: { p256dh: 'p', auth: 'a' } })
  await api('POST', '/api/jovenes', TOKEN.lid, { nombre_completo: 'Del Lider', fecha_nacimiento: '2005-01-01', celular: '3115556666', consentimiento_datos_personales: true, grupo_id: ID.g1 })
  await new Promise((r) => setTimeout(r, 800))
  const enviados = await fetch('http://127.0.0.1:54329/__push').then((x) => x.json())
  assert.equal(enviados.length, 1)
  assert.match(enviados[0].aviso.cuerpo, /Del Lider/)
})

describe('nombre escrito distinto', () => {
  const enviar = (extra) => api('POST', '/api/joven/registro', 'x', { fecha_nacimiento: '2005-01-01', celular: '3119990000', consentimiento_datos_personales: true, ...extra })
  const lista = async () => (await api('GET', '/api/solicitudes', TOKEN.adm)).body.data
  const resolver = (id, cuerpo) => api('POST', `/api/solicitudes/${id}`, TOKEN.adm, { accion: 'aprobar', ...cuerpo })

  const renombrar = () => fetch(`http://127.0.0.1:54329/rest/v1/jovenes?id=eq.${ID.j2}`, { method: 'PATCH', body: JSON.stringify({ nombre_completo: 'Carlos Andrés Mora' }) })

  test('lo reconoce por nombre incompleto y misma fecha', async () => {
    await renombrar()
    await enviar({ nombre_completo: 'carlos mora' })
    const [s] = await lista()
    assert.equal(s.tipo, 'actualizacion')
    assert.equal(s.joven_id, ID.j2)
  })
  test('el admin puede elegir quién es y conservar el nombre guardado', async () => {
    await enviar({ nombre_completo: 'Apodo Raro', fecha_nacimiento: '2004-04-04' })
    const [s] = await lista()
    assert.equal(s.tipo, 'registro')
    assert.equal((await resolver(s.id, { joven_id: ID.j3, conservar_nombre: true })).status, 200)
    const joven = await fila('jovenes', ID.j3)
    assert.equal(joven.nombre_completo, 'De Dos')
    assert.equal(joven.celular, '3119990000')
    assert.ok(!(await estado()).jovenes.some((j) => j.nombre_completo === 'Apodo Raro'))
  })
  test('el admin puede decir que es otra persona', async () => {
    await renombrar()
    await enviar({ nombre_completo: 'Carlos Mora' })
    const [s] = await lista()
    assert.equal(s.joven_id, ID.j2)
    assert.equal((await resolver(s.id, { joven_id: null })).status, 200)
    assert.equal((await fila('jovenes', ID.j2)).celular, '3000000000')
    assert.ok((await estado()).jovenes.some((j) => j.nombre_completo === 'Carlos Mora'))
  })
  test('trae sugerencias para elegir', async () => {
    await enviar({ nombre_completo: 'Grupo Sin', fecha_nacimiento: '2004-04-04' })
    const [s] = await lista()
    assert.ok(s.parecidos.some((p) => p.id === ID.j1))
  })
  test('el panel no deja crear el mismo nombre sin tildes', async () => {
    const r = await api('POST', '/api/jovenes', TOKEN.adm, { nombre_completo: 'dé  únó', fecha_nacimiento: '2005-01-01', celular: '3117770000', consentimiento_datos_personales: true })
    assert.equal(r.status, 400)
  })
})
