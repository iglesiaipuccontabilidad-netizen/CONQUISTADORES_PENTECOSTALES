import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  generarContrasenaTemporal, validarAlta, puedeAdministrar, rolesQuePuedeDar, errorDeCambio, gruposSinRelevo, etiquetaRol,
} from '../../lib/usuarios.ts'

test('contraseña temporal', () => {
  const claves = Array.from({ length: 200 }, () => generarContrasenaTemporal())
  for (const c of claves) {
    assert.equal(c.length, 12)
    assert.match(c, /[A-Z]/); assert.match(c, /[a-z]/); assert.match(c, /\d/)
    assert.doesNotMatch(c, /[0O1lI]/)
  }
  assert.equal(new Set(claves).size, 200)
})

test('alta: limpia y valida', () => {
  assert.deepEqual(validarAlta({ nombre: ' Ana Ruiz ', email: ' ANA@X.CO ', rol: 'lider' }).campos,
    { nombre_completo: 'Ana Ruiz', email: 'ana@x.co', rol: 'lider' })
  assert.ok(validarAlta({ nombre: 'Al', email: 'a@x.co', rol: 'lider' }).error)
  assert.ok(validarAlta({ nombre: 'Ana', email: 'mal', rol: 'lider' }).error)
  assert.ok(validarAlta({ nombre: 'Ana', email: 'a@x.co', rol: 'usuario' }).error)
})

const sup = { id: 's', rol: 'admin', es_superadmin: true }
const adm = { id: 'a', rol: 'admin', es_superadmin: false }
const adm2 = { id: 'a2', rol: 'admin', es_superadmin: false }
const lid = { id: 'l', rol: 'lider', es_superadmin: false }

test('quién administra a quién', () => {
  assert.equal(puedeAdministrar(sup, adm), true)
  assert.equal(puedeAdministrar(adm, lid), true)
  assert.equal(puedeAdministrar(adm, adm2), false)
  assert.equal(puedeAdministrar(adm, sup), false)
  assert.equal(puedeAdministrar(lid, lid), false)
  assert.deepEqual(rolesQuePuedeDar(sup), ['admin', 'lider', 'usuario'])
  assert.deepEqual(rolesQuePuedeDar(adm), ['lider', 'usuario'])
  assert.deepEqual(rolesQuePuedeDar(lid), [])
})

test('cambios prohibidos', () => {
  assert.ok(errorDeCambio(sup, sup, { rol: 'lider' }))
  assert.ok(errorDeCambio(sup, sup, { estado: 'inactivo' }))
  assert.ok(errorDeCambio(adm, lid, { rol: 'admin' }))
  assert.ok(errorDeCambio(adm, sup, { estado: 'inactivo' }))
  assert.equal(errorDeCambio(adm, lid, { estado: 'inactivo' }), null)
  assert.equal(errorDeCambio(sup, sup, {}), null)
})

test('grupos que quedarían sin líder', () => {
  assert.deepEqual(gruposSinRelevo(['g1', 'g2'], { rol: 'usuario', estado: 'activo' }, { g1: 'x' }), ['g2'])
  assert.deepEqual(gruposSinRelevo(['g1'], { rol: 'lider', estado: 'inactivo' }, {}), ['g1'])
  assert.deepEqual(gruposSinRelevo(['g1'], { rol: 'admin', estado: 'activo' }, {}), [])
})

test('etiquetas de nivel', () => {
  assert.equal(etiquetaRol('admin', true), 'Superadministrador')
  assert.equal(etiquetaRol('admin', false), 'Administrador del comité')
  assert.equal(etiquetaRol('lider'), 'Líder de subgrupo')
  assert.equal(etiquetaRol('usuario'), 'Sin permisos')
})
