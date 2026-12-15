import mongoose from 'mongoose'
import { Appointment, ATTENTION_STATUSES } from '../models/Appointment.js'
import { MedicalRecord } from '../models/MedicalRecord.js'
import { Patient } from '../models/Patient.js'

const NOT_FOUND = { error: 'No se encontró la atención en tu agenda.' }
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^\d{2}:\d{2}$/

function todayInChile() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date())
}

// Edad en años cumplidos a partir de "AAAA-MM-DD" (0 si no hay fecha)
export function ageFrom(birthDate, today = todayInChile()) {
  if (!DATE_PATTERN.test(birthDate ?? '')) return 0
  const [by, bm, bd] = birthDate.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  const hadBirthday = tm > bm || (tm === bm && td >= bd)
  return Math.max(0, ty - by - (hadBirthday ? 0 : 1))
}

// "15482733-1" → "15.482.733-1"
export function formatRut(rut) {
  const match = /^(\d+)-([\dK])$/.exec(rut ?? '')
  if (!match) return rut || 'Sin registro'
  return `${match[1].replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${match[2]}`
}

// La ficha de paciente se encuentra por el correo de la cuenta que reservó
async function findPatientFor(user) {
  if (!user?.email) return null
  return Patient.findOne({ email: user.email.toLowerCase() })
}

async function relevantHistoryFor(patient) {
  if (!patient) return []
  const records = await MedicalRecord.find({ patient: patient._id })
    .sort({ date: -1, createdAt: -1 })
    .limit(5)
  return [...new Set(records.map((record) => record.diagnosis))].slice(0, 3)
}

export function toAgendaItem(appointment, user, patient, relevantHistory) {
  return {
    id: appointment.id,
    date: appointment.date,
    time: appointment.time,
    patient: {
      id: patient?.id ?? `cuenta-${user?._id ?? 'desconocida'}`,
      fullName: patient?.fullName ?? user?.name ?? 'Paciente sin ficha',
      age: ageFrom(patient?.birthDate),
      rut: formatRut(patient?.rut),
      relevantHistory,
    },
    consultationType: appointment.specialty,
    reason: appointment.reason,
    box: appointment.box,
    status: appointment.attentionStatus,
    startedAt: appointment.startedAt,
    observations: appointment.observations,
    diagnosis: appointment.diagnosis,
    indication: appointment.indication,
  }
}

// Solo se actualizan los textos que vienen como texto
function textFields(fields) {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => typeof value === 'string'))
}

// GET /api/professionals/me/agenda?date=AAAA-MM-DD
export async function getMyAgenda(req, res) {
  const date = req.query.date ?? todayInChile()
  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) {
    return res.status(400).json({ error: 'La fecha de la agenda no es válida.' })
  }

  // El profesional solo ve las citas reservadas a su nombre
  const appointments = await Appointment.find({
    doctor: req.user.name,
    date,
    status: 'Confirmada',
  })
    .populate('patientUser', 'name email')
    .sort({ time: 1 })

  const agenda = []
  for (const appointment of appointments) {
    const user = appointment.patientUser
    const patient = await findPatientFor(user)
    agenda.push(toAgendaItem(appointment, user, patient, await relevantHistoryFor(patient)))
  }
  res.json(agenda)
}

// PATCH /api/appointments/:id/clinical-attention
export async function saveClinicalAttention(req, res) {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) return res.status(404).json(NOT_FOUND)

  const { reason, observations, diagnosis, indication, status, startedAt } = req.body ?? {}

  if (!ATTENTION_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'El estado de la atención no es válido.' })
  }
  if (startedAt !== null && startedAt !== undefined && !TIME_PATTERN.test(startedAt)) {
    return res.status(400).json({ error: 'La hora de inicio no es válida.' })
  }
  if (status === 'Finalizada' && !(typeof diagnosis === 'string' && diagnosis.trim())) {
    return res.status(400).json({ error: 'Para finalizar la atención debes registrar un diagnóstico.' })
  }

  // Anti-IDOR: solo puede editar citas de su propia agenda
  const appointment = await Appointment.findOneAndUpdate(
    { _id: id, doctor: req.user.name, status: 'Confirmada' },
    {
      ...textFields({ reason, observations, diagnosis, indication }),
      attentionStatus: status,
      startedAt: startedAt ?? null,
    },
    { returnDocument: 'after', runValidators: true },
  ).populate('patientUser', 'name email')
  if (!appointment) return res.status(404).json(NOT_FOUND)

  // Al finalizar, la atención queda en el historial médico del paciente
  const patient = await findPatientFor(appointment.patientUser)
  if (status === 'Finalizada' && patient) {
    await MedicalRecord.findOneAndUpdate(
      { appointment: appointment._id },
      {
        patient: patient._id,
        appointment: appointment._id,
        date: appointment.date,
        professionalName: req.user.name,
        specialty: appointment.specialty,
        diagnosis: appointment.diagnosis,
        treatment: appointment.indication || 'Sin indicaciones',
        observations: appointment.observations,
        createdBy: req.user.sub,
      },
      { upsert: true, runValidators: true },
    )
  }

  const item = toAgendaItem(appointment, appointment.patientUser, patient, await relevantHistoryFor(patient))
  res.json({
    reason: item.reason,
    observations: item.observations,
    diagnosis: item.diagnosis,
    indication: item.indication,
    status: item.status,
    startedAt: item.startedAt,
    patient: item.patient,
  })
}
