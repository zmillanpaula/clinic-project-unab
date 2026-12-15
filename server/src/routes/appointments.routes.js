import { Router } from 'express'
import {
  cancelAppointment,
  createAppointment,
  listMyAppointments,
} from '../controllers/appointments.controller.js'
import { saveClinicalAttention } from '../controllers/professionals.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

router.use(requireAuth)

// Reservas: solo pacientes, cada une con sus propias citas
const onlyPatients = requireRole('paciente')
router.get('/mine', onlyPatients, listMyAppointments)
router.post('/', onlyPatients, createAppointment)
router.patch('/:id/cancel', onlyPatients, cancelAppointment)

// Atención clínica: solo profesionales de salud, sobre su propia agenda
router.patch('/:id/clinical-attention', requireRole('profesional-salud'), saveClinicalAttention)

export default router
