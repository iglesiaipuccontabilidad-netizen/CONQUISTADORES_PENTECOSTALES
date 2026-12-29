import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VERSICULOS, partirLineas, versiculoPara } from '../../utils/tarjeta.ts'

test('cada persona tiene siempre el mismo versículo', () => {
  assert.equal(versiculoPara('abc'), versiculoPara('abc'))
  assert.ok(VERSICULOS.includes(versiculoPara('otra')))
  assert.ok(new Set(Array.from({ length: 30 }, (_, i) => versiculoPara(`id-${i}`))).size > 1)
})

test('parte el texto para que quepa', () => {
  const medir = (t) => t.length * 10
  assert.deepEqual(partirLineas('Ana María de los Ángeles', 100, medir), ['Ana María', 'de los', 'Ángeles'])
  assert.deepEqual(partirLineas('Supercalifragilistico', 100, medir), ['Supercalifragilistico'])
})
