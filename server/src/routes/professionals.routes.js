import { Router } from 'express'
import { getMyAgenda } from '../controllers/professionals.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

// Agenda: solo profesionales de salud, cada une ve la suya
router.use(requireAuth, requireRole('profesional-salud'))

router.get('/me/agenda', getMyAgenda)

export default router
