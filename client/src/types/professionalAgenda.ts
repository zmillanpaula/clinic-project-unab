export type ProfessionalAppointmentStatus =
  | 'Finalizada'
  | 'En consulta'
  | 'En espera'
  | 'Confirmada'

export interface AgendaPatient {
  id: string
  fullName: string
  age: number
  rut: string
  relevantHistory: string[]
}

export interface ProfessionalAppointment {
  id: string
  date: string
  time: string
  patient: AgendaPatient
  consultationType: string
  reason: string
  box: string
  status: ProfessionalAppointmentStatus
  startedAt: string | null
  observations: string
  diagnosis: string
  indication: string
}

export type ClinicalAttentionUpdate = Pick<
  ProfessionalAppointment,
  'reason' | 'observations' | 'diagnosis' | 'indication' | 'status' | 'startedAt'
>

export type ProfessionalAgendaSource = 'api' | 'demo'
