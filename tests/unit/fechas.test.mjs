import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calcularEdad, proximoCumpleanos, textoCumpleanos } from '../../utils/fechas.ts'

const dia = (a, m, d) => new Date(a, m - 1, d, 15, 30)

test('hoy cumple', () => {
  const p = proximoCumpleanos('2008-12-29', dia(2026, 12, 29))
  assert.equal(p.dias, 0)
  assert.equal(p.cumple, 18)
  assert.equal(calcularEdad('2008-12-29', dia(2026, 12, 29)), 18)
})
test('el día antes todavía no suma el año', () => {
  assert.equal(calcularEdad('2008-12-30', dia(2026, 12, 29)), 17)
  assert.equal(proximoCumpleanos('2008-12-30', dia(2026, 12, 29)).dias, 1)
})
test('cruza el año', () => {
  const p = proximoCumpleanos('2005-01-02', dia(2026, 12, 29))
  assert.equal(p.dias, 4)
  assert.equal(p.cumple, 22)
})
test('29 de febrero: en año normal se celebra el 1 de marzo, y la edad coincide', () => {
  assert.equal(proximoCumpleanos('2008-02-29', dia(2027, 2, 28)).dias, 1)
  assert.equal(proximoCumpleanos('2008-02-29', dia(2027, 3, 1)).dias, 0)
  assert.equal(calcularEdad('2008-02-29', dia(2027, 3, 1)), 19)
  assert.equal(proximoCumpleanos('2008-02-29', dia(2028, 2, 29)).dias, 0)
})
test('texto según el día del mes', () => {
  assert.equal(textoCumpleanos(10, 29), 'Cumplió')
  assert.equal(textoCumpleanos(29, 29), 'Hoy cumple')
  assert.equal(textoCumpleanos(30, 29), 'Cumple')
})
