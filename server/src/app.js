import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { corsMiddleware } from './config/cors.js'
import accessRoutes from './routes/access.routes.js'
import resourceRoutes from './routes/resources.routes.js'
import patientRoutes from './routes/patients.routes.js'
import medicalRecordRoutes from './routes/medicalRecords.routes.js'
import appointmentRoutes from './routes/appointments.routes.js'
import professionalRoutes from './routes/professionals.routes.js'

const app = express()
app.use(corsMiddleware())
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/access', accessRoutes)
app.use('/api/resources', resourceRoutes)
// Historial médico va ANTES de /api/patients: ese router solo deja pasar admin y recepción
app.use('/api/patients/:patientId/medical-records', medicalRecordRoutes)
app.use('/api/patients', patientRoutes)
app.use('/api/appointments', appointmentRoutes)
app.use('/api/professionals', professionalRoutes)

// Cualquier otra ruta de la API: 404 en JSON (no la página del front)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' })
})

// En la nube, el mismo servidor entrega el front compilado (client/dist)
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist')
if (existsSync(clientDist)) {
  app.use(express.static(clientDist))
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next()
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

// Manejador de errores: siempre al final
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ error: 'Datos inválidos: revisa los campos del formulario.' })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la solicitud no es un JSON válido.' })
  }
  if (err.code === 11000) {
    const message = err.keyPattern?.rut
      ? 'Ya existe un paciente registrado con ese RUT.'
      : 'Ese horario ya fue reservado. Por favor elige otro.'
    return res.status(409).json({ error: message })
  }
  console.error(err)
  res.status(500).json({ error: 'Error interno del servidor.' })
})

export default app
