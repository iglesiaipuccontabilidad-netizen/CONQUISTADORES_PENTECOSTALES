import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coincideNombre } from '../../utils/texto.ts'

test('busca sin tildes, sin mayúsculas y por varias palabras en cualquier orden', () => {
  assert.equal(coincideNombre('Karina López Gómez', 'karina'), true)
  assert.equal(coincideNombre('Karina López Gómez', '  LOPEZ  kar '), true)
  assert.equal(coincideNombre('Karina López Gómez', 'karina perez'), false)
  assert.equal(coincideNombre('Karina López Gómez', ''), true)
})
