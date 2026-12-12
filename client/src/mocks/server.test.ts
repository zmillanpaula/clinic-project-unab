import { expect, test } from '@jest/globals'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import { authenticateAccount } from '../services/accessService'
import {
  fetchProfessionalAgenda,
  saveClinicalAttention,
} from '../services/professionalAgendaService'

test('registers the access handlers for tests', () => {
  expect(server.listHandlers()).toHaveLength(1)
})

test('allows the patient demo account to sign in with its documented username', async () => {
  await expect(
    authenticateAccount({
      email: 'maria.lopez',
      password: 'PacienteClave123!',
      roleId: 'paciente',
    }),
  ).resolves.toEqual({
    email: 'paciente@example.cl',
    name: 'Camila Morales',
    roleId: 'paciente',
  })
})

test('allows the health professional demo account to sign in', async () => {
  await expect(
    authenticateAccount({
      email: 'profesional@example.cl',
      password: 'ProfesionalClave123!',
      roleId: 'profesional-salud',
    }),
  ).resolves.toEqual({
    email: 'profesional@example.cl',
    name: 'Dr. Moreno',
    roleId: 'profesional-salud',
  })
})

test('uses the local demo agenda when the agenda endpoint responds with 502', async () => {
  server.use(
    http.get('/api/professionals/me/agenda', () =>
      HttpResponse.json({ error: 'Servicio temporalmente no disponible' }, { status: 502 }),
    ),
  )

  const result = await fetchProfessionalAgenda('2026-06-18')

  expect(result.source).toBe('demo')
  expect(result.appointments).toHaveLength(6)
  expect(result.appointments[1]?.patient.fullName).toBe('Martín Silva')
})

test('keeps clinical attention updates local when the API responds with 404', async () => {
  server.use(
    http.patch('/api/appointments/:appointmentId/clinical-attention', () =>
      HttpResponse.json({ error: 'Ruta no disponible' }, { status: 404 }),
    ),
  )

  const result = await saveClinicalAttention('demo-appointment-02', {
    reason: 'Control cardiológico anual',
    observations: 'Evolución estable',
    diagnosis: 'Hipertensión controlada',
    indication: 'Continuar tratamiento',
    status: 'Finalizada',
    startedAt: '09:17',
  })

  expect(result).toEqual({ updates: {}, source: 'demo' })
})
