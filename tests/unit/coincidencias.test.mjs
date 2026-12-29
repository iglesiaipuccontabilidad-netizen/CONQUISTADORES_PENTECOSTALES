import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buscarCoincidencia, nombreComparable } from '../../lib/coincidencias.ts'

const j = (id, nombre_completo, fecha_nacimiento, celular) => ({ id, nombre_completo, fecha_nacimiento, celular })
const lista = [
  j('1', 'Juan David Pérez Gómez', '2005-03-10', '3001111111'),
  j('2', 'María José Rodríguez', '2007-08-02', '3002222222'),
  j('3', 'Ana Pérez Gómez', '2008-01-01', '3003333333'),
  j('4', 'Luisa Martínez', '2006-05-05', '3004444444'),
]
const buscar = (nombre, fecha, celular) => buscarCoincidencia({ nombre_completo: nombre, fecha_nacimiento: fecha, celular }, lista)

test('tildes, mayúsculas y espacios no cuentan', () => {
  assert.equal(nombreComparable('  María   José '), 'maria jose')
  assert.equal(buscar('maria jose rodriguez', '1999-01-01', '3999999999').id, '2')
})
test('nombre incompleto o mal escrito con la misma fecha, aunque cambie de celular', () => {
  assert.equal(buscar('Juan Pérez', '2005-03-10', '3999999999').id, '1')
  assert.equal(buscar('David Perez Gomez', '2005-03-10', '3999999999').id, '1')
  assert.equal(buscar('Juan Dabid Peres', '2005-03-10', '3999999999').id, '1')
  assert.equal(buscar('Luiza Martines', '2006-05-05', '3999999999').id, '4')
})
test('hermanos gemelos o con el mismo celular no se confunden', () => {
  const r = buscar('María Pérez Gómez', '2008-01-01', '3003333333')
  assert.equal(r.id, null)
  assert.equal(r.parecidos[0].id, '3')
})
test('con otra fecha solo se sugiere', () => {
  const r = buscar('Juan Pérez', '1990-01-01', '3999999999')
  assert.equal(r.id, null)
  assert.ok(r.parecidos.some((p) => p.id === '1'))
})
test('alguien totalmente distinto no trae sugerencias', () => {
  const r = buscar('Carlos Ruiz', '2004-04-04', '3888888888')
  assert.deepEqual([r.id, r.parecidos.length], [null, 0])
})
