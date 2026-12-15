// Pruebas de la API que no necesitan base de datos:
// autenticación, permisos por rol y validaciones que responden antes de consultar MongoDB.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import request from 'supertest'

process.env.JWT_SECRET = 'secreto-solo-para-pruebas'
const { default: app } = await import('../src/app.js')
const { ageFrom, formatRut, toAgendaItem } = await import('../src/controllers/professionals.controller.js')

const VALID_ID = '64b7f0c2a1b2c3d4e5f60718'

function tokenFor(roleId, name = 'Dra. Paula Lagos') {
  return jwt.sign({ sub: VALID_ID, email: `${roleId}@example.cl`, name, roleId }, process.env.JWT_SECRET)
}
const auth = (roleId) => ({ Authorization: `Bearer ${tokenFor(roleId)}` })

test('GET /api/health responde ok', async () => {
  const res = await request(app).get('/api/health')
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { status: 'ok' })
})

test('una ruta de API inexistente responde 404 en JSON', async () => {
  const res = await request(app).get('/api/no-existe')
  assert.equal(res.status, 404)
  assert.equal(res.body.error, 'Ruta no encontrada.')
})

test('un JSON mal formado responde 400', async () => {
  const res = await request(app)
    .post('/api/access/login')
    .set('Content-Type', 'application/json')
    .send('{mal json')
  assert.equal(res.status, 400)
})

// ---------- Historial médico ----------
const historyUrl = `/api/patients/${VALID_ID}/medical-records`

test('historial médico: sin sesión → 401', async () => {
  const res = await request(app).get(historyUrl)
  assert.equal(res.status, 401)
})

test('historial médico: un paciente no puede verlo → 403', async () => {
  const res = await request(app).get(historyUrl).set(auth('paciente'))
  assert.equal(res.status, 403)
})

test('historial médico: recepción no puede escribir diagnósticos → 403', async () => {
  const res = await request(app).post(historyUrl).set(auth('recepcionista')).send({})
  assert.equal(res.status, 403)
})

for (const roleId of ['administrador', 'recepcionista', 'profesional-salud']) {
  test(`historial médico: ${roleId} pasa el control de permisos (id inválido → 404)`, async () => {
    const res = await request(app).get('/api/patients/no-es-un-id/medical-records').set(auth(roleId))
    assert.equal(res.status, 404)
    assert.equal(res.body.error, 'No se encontró el paciente.')
  })
}

// ---------- Agenda del profesional ----------
test('agenda: sin sesión → 401', async () => {
  const res = await request(app).get('/api/professionals/me/agenda')
  assert.equal(res.status, 401)
})

for (const roleId of ['administrador', 'recepcionista', 'paciente']) {
  test(`agenda: ${roleId} no tiene acceso → 403`, async () => {
    const res = await request(app).get('/api/professionals/me/agenda').set(auth(roleId))
    assert.equal(res.status, 403)
  })
}

test('agenda: fecha inválida → 400', async () => {
  const res = await request(app)
    .get('/api/professionals/me/agenda?date=15-12-2026')
    .set(auth('profesional-salud'))
  assert.equal(res.status, 400)
})

// ---------- Atención clínica ----------
const attentionUrl = (id) => `/api/appointments/${id}/clinical-attention`
const attention = {
  reason: 'Control',
  observations: 'Estable',
  diagnosis: 'Rinitis alérgica',
  indication: 'Reposo',
  status: 'Finalizada',
  startedAt: '16:05',
}

test('atención clínica: un paciente no puede registrarla → 403', async () => {
  const res = await request(app).patch(attentionUrl(VALID_ID)).set(auth('paciente')).send(attention)
  assert.equal(res.status, 403)
})

test('atención clínica: estado inválido → 400', async () => {
  const res = await request(app)
    .patch(attentionUrl(VALID_ID))
    .set(auth('profesional-salud'))
    .send({ ...attention, status: 'Inventado' })
  assert.equal(res.status, 400)
})

test('atención clínica: no se puede finalizar sin diagnóstico → 400', async () => {
  const res = await request(app)
    .patch(attentionUrl(VALID_ID))
    .set(auth('profesional-salud'))
    .send({ ...attention, diagnosis: '  ' })
  assert.equal(res.status, 400)
})

test('atención clínica: hora de inicio inválida → 400', async () => {
  const res = await request(app)
    .patch(attentionUrl(VALID_ID))
    .set(auth('profesional-salud'))
    .send({ ...attention, startedAt: '4pm' })
  assert.equal(res.status, 400)
})

test('atención clínica: id inválido → 404', async () => {
  const res = await request(app).patch(attentionUrl('123')).set(auth('profesional-salud')).send(attention)
  assert.equal(res.status, 404)
})

test('reservas: el profesional no puede usar las rutas del paciente → 403', async () => {
  const res = await request(app).get('/api/appointments/mine').set(auth('profesional-salud'))
  assert.equal(res.status, 403)
})

// ---------- Funciones de la agenda ----------
test('ageFrom calcula años cumplidos', () => {
  assert.equal(ageFrom('1990-03-14', '2026-12-15'), 36)
  assert.equal(ageFrom('1990-12-16', '2026-12-15'), 35)
  assert.equal(ageFrom('', '2026-12-15'), 0)
})

test('formatRut agrega puntos', () => {
  assert.equal(formatRut('15482733-1'), '15.482.733-1')
  assert.equal(formatRut('9876543-K'), '9.876.543-K')
  assert.equal(formatRut(undefined), 'Sin registro')
})

test('toAgendaItem arma la cita con los datos que espera el front', () => {
  const appointment = {
    id: 'a1', date: '2026-12-15', time: '16:00', specialty: 'Medicina General', reason: 'Control',
    box: 'Box 04', attentionStatus: 'En espera', startedAt: null, observations: '', diagnosis: '', indication: '',
  }
  const user = { _id: 'u1', name: 'Camila Morales', email: 'paciente@example.cl' }
  const patient = { id: 'p1', fullName: 'Camila Morales', birthDate: '1990-03-14', rut: '15482733-1' }
  const item = toAgendaItem(appointment, user, patient, ['Rinitis alérgica'])
  assert.equal(item.status, 'En espera')
  assert.equal(item.consultationType, 'Medicina General')
  assert.equal(item.patient.id, 'p1')
  assert.equal(item.patient.rut, '15.482.733-1')
  assert.deepEqual(item.patient.relevantHistory, ['Rinitis alérgica'])

  const sinFicha = toAgendaItem(appointment, user, null, [])
  assert.equal(sinFicha.patient.fullName, 'Camila Morales')
  assert.equal(sinFicha.patient.rut, 'Sin registro')
})
