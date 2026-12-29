// Supabase simulado en memoria: solo lo que usan las rutas. No es PostgREST completo.
import http from 'node:http'
import { randomUUID } from 'node:crypto'

export const PUERTO_MOCK = 54329
export const ID = {
  sup: '00000000-0000-4000-8000-000000000001',
  adm: '00000000-0000-4000-8000-000000000002',
  lid: '00000000-0000-4000-8000-000000000003',
  lid2: '00000000-0000-4000-8000-000000000004',
  baja: '00000000-0000-4000-8000-000000000005',
  g1: '10000000-0000-4000-8000-000000000001',
  g2: '10000000-0000-4000-8000-000000000002',
  j1: '20000000-0000-4000-8000-000000000001',
  j2: '20000000-0000-4000-8000-000000000002',
  j3: '20000000-0000-4000-8000-000000000003',
}

let db
export function reiniciar() {
  const cuenta = (id, correo, rol, extra = {}) => ({
    fila: { id, email: correo, nombre_completo: correo.split('@')[0], rol, estado: 'activo', es_superadmin: false, ...extra },
    auth: { id, email: correo, password: 'Clave-segura-1', app_metadata: {} },
  })
  const cuentas = [
    cuenta(ID.sup, 'sup@x.co', 'admin', { es_superadmin: true }),
    cuenta(ID.adm, 'adm@x.co', 'admin'),
    cuenta(ID.lid, 'lid@x.co', 'lider'),
    cuenta(ID.lid2, 'lid2@x.co', 'lider'),
    cuenta(ID.baja, 'baja@x.co', 'admin', { estado: 'inactivo' }),
  ]
  const joven = (id, nombre, grupo_id) => ({ id, nombre_completo: nombre, grupo_id, estado: 'activo', celular: '3000000000', fecha_nacimiento: '2005-01-01', created_at: '2026-01-01' })
  db = {
    users: cuentas.map((c) => c.fila),
    auth: cuentas.map((c) => c.auth),
    grupos: [
      { id: ID.g1, nombre: 'Jovenes A', lider_id: ID.lid, estado: 'activo' },
      { id: ID.g2, nombre: 'Jovenes B', lider_id: ID.lid2, estado: 'activo' },
    ],
    jovenes: [joven(ID.j1, 'Sin Grupo', null), joven(ID.j2, 'De Uno', ID.g1), joven(ID.j3, 'De Dos', ID.g2)],
    actividad_usuarios: [],
    push_suscripciones: [],
    solicitudes: [],
    notificaciones_config: [{ clave: 'vapid_publica', valor: 'clave-publica-prueba' }, { clave: 'vapid_privada', valor: 'x' }, { clave: 'cron_secreto', valor: 'secreto-prueba' }],
    notificaciones_enviadas: [],
    push: [],
    fallarEn: null,
  }
}
reiniciar()

export const TOKEN = { sup: `tok:${ID.sup}`, adm: `tok:${ID.adm}`, lid: `tok:${ID.lid}`, lid2: `tok:${ID.lid2}`, baja: `tok:${ID.baja}` }
const publico = (a) => ({ id: a.id, email: a.email, app_metadata: a.app_metadata, user_metadata: {}, aud: 'authenticated' })

function cumple(fila, columna, expr) {
  if (expr.startsWith('not.')) return !cumple(fila, columna, expr.slice(4))
  const [op, ...resto] = expr.split('.')
  const valor = resto.join('.')
  if (op === 'eq') return String(fila[columna]) === valor
  if (op === 'ilike') return String(fila[columna]).toLowerCase() === valor.replace(/\\(.)/g, '$1').toLowerCase()
  if (op === 'neq') return String(fila[columna]) !== valor
  if (op === 'is') return fila[columna] === null || fila[columna] === undefined
  if (op === 'in') return valor.replace(/^\(|\)$/g, '').split(',').map((v) => v.replace(/"/g, '')).includes(String(fila[columna]))
  throw new Error('filtro no soportado: ' + expr)
}

function filtrar(filas, query) {
  return filas.filter((fila) => [...query].every(([k, v]) => {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k)) return true
    if (k === 'or') {
      const partes = v.slice(1, -1).match(/[a-z_]+\.in\.\([^)]*\)|[^,]+/g)
      return partes.some((p) => { const [col, ...r] = p.split('.'); return cumple(fila, col, r.join('.')) })
    }
    return cumple(fila, k, v)
  }))
}

function embeber(tabla, fila, select) {
  const s = { ...fila }
  if (tabla === 'grupos' && select?.includes('lider:users')) s.lider = db.users.find((u) => u.id === fila.lider_id) ?? null
  if (tabla === 'jovenes' && select?.includes('grupo:grupos')) s.grupo = db.grupos.find((g) => g.id === fila.grupo_id) ?? null
  if (select && !select.includes('*') && !select.includes('(')) {
    const columnas = select.split(',').map((c) => c.trim())
    return Object.fromEntries(columnas.map((c) => [c, s[c]]))
  }
  return s
}

async function manejar(req, res, cuerpo) {
  const url = new URL(req.url, 'http://x')
  const ruta = url.pathname
  const enviar = (estado, datos) => {
    res.writeHead(estado, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' })
    res.end(datos === undefined ? '' : JSON.stringify(datos))
  }
  if (req.method === 'OPTIONS') return enviar(204)
  if (ruta === '/__estado') return enviar(200, db)
  // Salida de las notificaciones en las pruebas (PUSH_SALIDA)
  if (ruta === '/__push') {
    if (req.method === 'GET') return enviar(200, db.push)
    if (cuerpo.endpoint.endsWith('vencida')) return enviar(410, {})
    db.push.push(cuerpo)
    return enviar(201, {})
  }
  if (ruta === '/__reiniciar') { reiniciar(); return enviar(200, {}) }
  if (ruta === '/__fallar') { db.fallarEn = url.searchParams.get('en'); return enviar(200, {}) }

  const token = (req.headers.authorization ?? '').replace('Bearer ', '')
  const quien = db.auth.find((a) => token === `tok:${a.id}`)
  const sesion = (a) => ({ access_token: `tok:${a.id}`, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `ref:${a.id}`, user: publico(a) })

  if (ruta === '/auth/v1/user') {
    if (!quien) return enviar(401, { message: 'invalid' })
    if (req.method === 'PUT') quien.password = cuerpo.password ?? quien.password
    return enviar(200, publico(quien))
  }
  if (ruta === '/auth/v1/token') {
    const grant = url.searchParams.get('grant_type')
    const a = grant === 'password'
      ? db.auth.find((x) => x.email === cuerpo.email && x.password === cuerpo.password)
      : db.auth.find((x) => cuerpo.refresh_token === `ref:${x.id}`)
    return a ? enviar(200, sesion(a)) : enviar(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
  }
  if (ruta === '/auth/v1/logout') return enviar(204)
  if (ruta.startsWith('/auth/v1/admin/users')) {
    const id = ruta.split('/')[5]
    if (req.method === 'POST') {
      if (db.auth.some((a) => a.email === cuerpo.email)) return enviar(422, { error_code: 'email_exists', msg: 'exists' })
      const nuevo = { id: randomUUID(), email: cuerpo.email, password: cuerpo.password, app_metadata: cuerpo.app_metadata ?? {} }
      db.auth.push(nuevo)
      // Como el disparador handle_new_user
      db.users.push({ id: nuevo.id, email: nuevo.email, nombre_completo: nuevo.email, rol: 'usuario', estado: 'activo', es_superadmin: false })
      return enviar(200, publico(nuevo))
    }
    const a = db.auth.find((x) => x.id === id)
    if (!a) return enviar(404, { msg: 'not found' })
    if (req.method === 'PUT') {
      if (cuerpo.password) a.password = cuerpo.password
      if (cuerpo.app_metadata) a.app_metadata = { ...a.app_metadata, ...cuerpo.app_metadata }
    }
    if (req.method === 'DELETE') {
      db.auth = db.auth.filter((x) => x.id !== id)
      db.users = db.users.filter((x) => x.id !== id)
    }
    return enviar(200, publico(a))
  }

  const tabla = ruta.replace('/rest/v1/', '')
  if (!db[tabla]) return enviar(404, { message: 'sin tabla ' + tabla })
  if (db.fallarEn === `${req.method} ${tabla}`) return enviar(500, { code: 'XX000', message: 'falla simulada' })
  const select = url.searchParams.get('select')
  const uno = (req.headers.accept ?? '').includes('vnd.pgrst.object')
  const responder = (filas, estado = 200) => {
    const salida = filas.map((f) => embeber(tabla, f, select))
    if (!uno) return enviar(estado, salida)
    return salida.length === 1 ? enviar(estado, salida[0]) : enviar(406, { code: 'PGRST116', message: 'no rows' })
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    let filas = filtrar(db[tabla], url.searchParams)
    const orden = url.searchParams.get('order')?.split('.')[0]
    if (orden) filas = [...filas].sort((a, b) => String(a[orden]).localeCompare(String(b[orden])))
    const desde = Number(url.searchParams.get('offset') ?? 0)
    const limite = url.searchParams.get('limit')
    return responder(limite ? filas.slice(desde, desde + Number(limite)) : filas.slice(desde))
  }
  if (req.method === 'POST') {
    // Como las columnas NOT NULL de la base real
    const obligatorias = { grupos: ['nombre', 'created_by'] }[tabla] ?? []
    for (const f of Array.isArray(cuerpo) ? cuerpo : [cuerpo]) {
      const falta = obligatorias.find((c) => f[c] === undefined || f[c] === null)
      if (falta) return enviar(400, { code: '23502', message: `null value in column "${falta}"` })
    }
    if (tabla === 'notificaciones_enviadas' && db[tabla].some((x) => x.fecha === cuerpo.fecha)) return enviar(409, { code: '23505', message: 'duplicate key' })
    const clave = url.searchParams.get('on_conflict') ?? 'id'
    const nuevas = (Array.isArray(cuerpo) ? cuerpo : [cuerpo]).map((f) => {
      const previa = (req.headers.prefer ?? '').includes('merge-duplicates') && db[tabla].find((x) => x[clave] === f[clave])
      if (previa) return Object.assign(previa, f)
      const fila = { id: randomUUID(), ...(tabla === 'grupos' && { estado: 'activo' }), ...(tabla === 'solicitudes' && { estado: 'pendiente', creada: new Date().toISOString() }), ...f }
      db[tabla].push(fila)
      return fila
    })
    return responder(nuevas, 201)
  }
  if (req.method === 'PATCH') {
    const filas = filtrar(db[tabla], url.searchParams)
    // Como unique_grupo_name_per_lider
    if (tabla === 'grupos' && cuerpo.lider_id) {
      const nombres = [...filas, ...db.grupos.filter((g) => g.lider_id === cuerpo.lider_id && !filas.includes(g))].map((g) => g.nombre)
      if (new Set(nombres).size < nombres.length) return enviar(409, { code: '23505', message: 'duplicate key' })
    }
    filas.forEach((f) => Object.assign(f, cuerpo))
    return responder(filas)
  }
  if (req.method === 'DELETE') {
    const fuera = filtrar(db[tabla], url.searchParams)
    db[tabla] = db[tabla].filter((f) => !fuera.includes(f))
    return responder(fuera)
  }
  enviar(405, {})
}

export function iniciarMock(puerto = PUERTO_MOCK) {
  const servidor = http.createServer((req, res) => {
    let texto = ''
    req.on('data', (c) => (texto += c))
    req.on('end', () => manejar(req, res, texto ? JSON.parse(texto) : {}).catch((e) => {
      console.error(e); res.writeHead(500); res.end(JSON.stringify({ message: e.message }))
    }))
  })
  return new Promise((ok) => servidor.listen(puerto, () => ok(servidor)))
}

if (process.argv[1]?.endsWith('mock-supabase.mjs')) iniciarMock().then(() => console.log('mock listo'))
