import mongoose from 'mongoose'
import { MedicalRecord } from '../models/MedicalRecord.js'
import { Patient } from '../models/Patient.js'

const PATIENT_NOT_FOUND = { error: 'No se encontró el paciente.' }

// Fecha de hoy en Chile, en formato AAAA-MM-DD
function todayInChile() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date())
}

async function findPatient(patientId) {
  if (!mongoose.isValidObjectId(patientId)) return null
  return Patient.findById(patientId)
}

export async function listMedicalRecords(req, res) {
  const patient = await findPatient(req.params.patientId)
  if (!patient) return res.status(404).json(PATIENT_NOT_FOUND)

  const records = await MedicalRecord.find({ patient: patient._id }).sort({ date: -1, createdAt: -1 })
  res.json(records)
}

export async function createMedicalRecord(req, res) {
  const patient = await findPatient(req.params.patientId)
  if (!patient) return res.status(404).json(PATIENT_NOT_FOUND)

  const { date, professionalName, specialty, diagnosis, treatment, observations } = req.body ?? {}

  if (typeof date === 'string' && date > todayInChile()) {
    return res.status(400).json({ error: 'La fecha del registro no puede ser futura.' })
  }

  const record = await MedicalRecord.create({
    patient: patient._id, // viene de la URL, no del formulario
    date,
    professionalName,
    specialty,
    diagnosis,
    treatment,
    observations,
    createdBy: req.user.sub, // queda registrado quién lo escribió
  })
  res.status(201).json(record)
}
