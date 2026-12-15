import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connectDB } from '../config/db.js'
import { User } from '../models/User.js'
import { Resource } from '../models/Resource.js'
import { Patient } from '../models/Patient.js'
import { Appointment } from '../models/Appointment.js'
import { MedicalRecord } from '../models/MedicalRecord.js'
import { INITIAL_CLINICAL_RESOURCES } from '../data/clinicalResources.js'
import { INITIAL_PATIENTS } from '../data/patients.js'
import { normalizeRut } from '../utils/rut.js'

// El nombre del profesional debe coincidir con el "doctor" de las reservas: así arma su agenda
const PROFESSIONAL_NAME = 'Dra. Paula Lagos'

const DEMO_ACCOUNTS = [
  { username: 'maria.lopez', name: 'maria.lopez', email: 'administrador@example.cl', password: 'AdminClave123!', roleId: 'administrador' },
  { username: 'maria.lopez', name: 'maria.lopez', email: 'recepcionista@example.cl', password: 'RecepcionClave123!', roleId: 'recepcionista' },
  { username: 'maria.lopez', name: PROFESSIONAL_NAME, email: 'profesional@example.cl', password: 'ProfesionalClave123!', roleId: 'profesional-salud' },
  { username: 'maria.lopez', name: 'Camila Morales', email: 'paciente@example.cl', password: 'PacienteClave123!', roleId: 'paciente' },
]

// Ficha clínica de la cuenta paciente (se enlaza por correo)
const DEMO_PATIENT_RECORD = {
  rut: '15.482.733-1',
  fullName: 'Camila Morales',
  birthDate: '1990-03-14',
  healthPlan: 'Fonasa B',
  address: 'Av. Irarrázaval 2450',
  commune: 'Ñuñoa',
  email: 'paciente@example.cl',
  phone: '+56 9 6234 1122',
  emergencyContactName: 'Rosa Morales',
  emergencyRelationship: 'Madre',
  emergencyPhone: '+56 9 7345 2233',
  status: 'Activo',
}

try {
  await connectDB()

  // 1. Cuentas de prueba
  for (const { password, ...profile } of DEMO_ACCOUNTS) {
    const passwordHash = await bcrypt.hash(password, 10)
    await User.findOneAndUpdate(
      { email: profile.email },
      { ...profile, passwordHash },
      { upsert: true, runValidators: true },
    )
    console.log(`✔ ${profile.email}`)
  }

  // 2. Centros y box
  for (const { id, ...resource } of INITIAL_CLINICAL_RESOURCES) {
    await Resource.findOneAndUpdate(
      { name: resource.name, location: resource.location },
      resource,
      { upsert: true, runValidators: true },
    )
  }
  console.log(`✔ ${INITIAL_CLINICAL_RESOURCES.length} centros y box`)

  // 3. Pacientes
  for (const patient of [...INITIAL_PATIENTS, DEMO_PATIENT_RECORD]) {
    const rut = normalizeRut(patient.rut)
    await Patient.findOneAndUpdate(
      { rut },
      { ...patient, rut },
      { upsert: true, runValidators: true },
    )
  }
  console.log(`✔ ${INITIAL_PATIENTS.length + 1} pacientes`)

  // 4. Una cita de ejemplo para la cuenta paciente (solo si no tiene ninguna)
  const demoPatient = await User.findOne({ email: 'paciente@example.cl' })
  const existingAppointments = await Appointment.countDocuments({ patientUser: demoPatient._id })
  if (existingAppointments === 0) {
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(nextWeek)
    await Appointment.create({
      patientUser: demoPatient._id,
      date,
      time: '10:30',
      center: 'Centro Médico Providencia',
      specialty: 'Medicina General',
      doctor: PROFESSIONAL_NAME,
      box: 'Box 04',
    })
    console.log(`✔ cita de ejemplo para paciente@example.cl (${date})`)
  }

  // 5. Una cita HOY en la agenda del profesional (para probar la atención clínica)
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date())
  await Appointment.findOneAndUpdate(
    { doctor: PROFESSIONAL_NAME, date: today, time: '16:00', status: 'Confirmada' },
    {
      $setOnInsert: {
        patientUser: demoPatient._id,
        center: 'Centro Médico Providencia',
        specialty: 'Medicina General',
        box: 'Box 04',
        reason: 'Control general',
      },
    },
    { upsert: true, runValidators: true },
  )
  console.log(`✔ cita de hoy (${today} 16:00) en la agenda de ${PROFESSIONAL_NAME}`)

  // 6. Historial médico de ejemplo (solo si el paciente no tiene registros)
  const professional = await User.findOne({ email: 'profesional@example.cl' })
  const demoHistory = [
    {
      rut: '15.482.733-1',
      date: '2026-08-20',
      specialty: 'Medicina General',
      diagnosis: 'Rinitis alérgica',
      treatment: 'Loratadina 10 mg al día por 14 días',
      observations: 'Síntomas estacionales.',
    },
    {
      rut: '18.245.620-9',
      date: '2026-10-02',
      specialty: 'Medicina General',
      diagnosis: 'Hipertensión arterial',
      treatment: 'Control de presión semanal y dieta baja en sodio',
      observations: 'Derivar a cardiología si no mejora.',
    },
  ]
  for (const { rut, ...record } of demoHistory) {
    const patient = await Patient.findOne({ rut: normalizeRut(rut) })
    if (await MedicalRecord.countDocuments({ patient: patient._id })) continue
    await MedicalRecord.create({
      ...record,
      patient: patient._id,
      professionalName: PROFESSIONAL_NAME,
      createdBy: professional._id,
    })
  }
  console.log('✔ historial médico de ejemplo')

  console.log('Datos de prueba cargados')
} catch (error) {
  console.error('Error al cargar datos:', error.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}