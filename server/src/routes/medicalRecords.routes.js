import { Router } from 'express'
import {
  createMedicalRecord,
  listMedicalRecords,
} from '../controllers/medicalRecords.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

// mergeParams: para leer :patientId de la ruta "padre"
const router = Router({ mergeParams: true })

router.use(requireAuth)

// Ver historial: administración, recepción y profesionales de salud.
// Escribir diagnósticos: solo profesionales de salud y administración (dato sensible).
router.get('/', requireRole('administrador', 'recepcionista', 'profesional-salud'), listMedicalRecords)
router.post('/', requireRole('administrador', 'profesional-salud'), createMedicalRecord)

export default router
