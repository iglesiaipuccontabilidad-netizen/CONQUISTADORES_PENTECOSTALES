import { test } from 'node:test'
import assert from 'node:assert/strict'
import { avisosDelDia, hoyEnColombia, endpointPermitido } from '../../lib/avisos.ts'

const hoy = new Date(2026, 11, 29)
const j = (id, nombre_completo, fecha_nacimiento, grupo_id = null) => ({ id, nombre_completo, fecha_nacimiento, grupo_id })
const jovenes = [
  j('1', 'Ana Ruiz', '2008-12-29', 'g1'),
  j('2', 'Luis Gómez', '2007-12-30', 'g2'),
  j('3', 'Sara Díaz', '2005-06-01', 'g1'),
]
const grupos = [{ id: 'g1', lider_id: 'L1' }, { id: 'g2', lider_id: 'L2' }]
const usuarios = [{ id: 'A', rol: 'admin' }, { id: 'L1', rol: 'lider' }, { id: 'L2', rol: 'lider' }, { id: 'L3', rol: 'lider' }, { id: 'U', rol: 'usuario' }]
const para = (lista, id) => lista.find((a) => a.usuarioId === id)

test('el administrador recibe todos; cada líder solo los de su grupo', () => {
  const a = avisosDelDia({ jovenes, grupos, usuarios, hoy })
  assert.deepEqual(a.map((x) => x.usuarioId).sort(), ['A', 'L1', 'L2'])
  // El título es corto para que el celular no lo corte; el nombre va en el texto
  assert.equal(para(a, 'A').titulo, '🎂 Cumpleaños de hoy')
  assert.match(para(a, 'A').cuerpo, /^Ana Ruiz cumple 18/)
  assert.match(para(a, 'A').cuerpo, /Mañana: Luis Gómez/)
  assert.equal(para(a, 'L1').titulo, '🎂 Cumpleaños de hoy')
  assert.equal(para(a, 'L2').titulo, '🎂 Cumpleaños de mañana')
  assert.match(para(a, 'L2').cuerpo, /^Luis Gómez cumple/)
  assert.equal(para(a, 'A').url, '/dashboard/cumpleanos')
})
test('varios el mismo día se resumen', () => {
  const a = avisosDelDia({ jovenes: [...jovenes, j('4', 'Pedro Paz', '2009-12-29')], grupos, usuarios, hoy })
  assert.equal(para(a, 'A').titulo, '🎂 Cumpleaños de hoy (2)')
  assert.match(para(a, 'A').cuerpo, /Ana Ruiz, Pedro Paz/)
})
test('sin cumpleaños no se molesta a nadie', () => {
  assert.deepEqual(avisosDelDia({ jovenes: [jovenes[2]], grupos, usuarios, hoy }), [])
})
test('la fecha se toma en Colombia, no en el reloj del servidor', () => {
  const f = hoyEnColombia(new Date('2026-12-30T02:00:00Z'))
  assert.deepEqual([f.getFullYear(), f.getMonth() + 1, f.getDate()], [2026, 12, 29])
})
test('solo se envía a los servicios de notificaciones de los navegadores', () => {
  assert.equal(endpointPermitido('https://fcm.googleapis.com/fcm/send/abc'), true)
  assert.equal(endpointPermitido('https://updates.push.services.mozilla.com/wpush/v2/x'), true)
  assert.equal(endpointPermitido('https://web.push.apple.com/x'), true)
  assert.equal(endpointPermitido('https://wns2-par02p.notify.windows.com/w/?token=1'), true)
  assert.equal(endpointPermitido('http://fcm.googleapis.com/x'), false)
  assert.equal(endpointPermitido('https://fcm.googleapis.com.malo.com/x'), false)
  assert.equal(endpointPermitido('https://169.254.169.254/x'), false)
  assert.equal(endpointPermitido('no es url'), false)
})
