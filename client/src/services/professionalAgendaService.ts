import { createDemoProfessionalAgenda } from '../constants/professionalAgenda'
import type {
  ClinicalAttentionUpdate,
  ProfessionalAppointment,
  ProfessionalAgendaSource,
} from '../types/professionalAgenda'
import { ApiRequestError, axiosInstance } from './axiosInstance'

export interface ProfessionalAgendaResult {
  appointments: ProfessionalAppointment[]
  source: ProfessionalAgendaSource
}

export interface SaveClinicalAttentionResult {
  updates: Partial<ProfessionalAppointment>
  source: ProfessionalAgendaSource
}

function canUseDemoFallback(error: unknown) {
  if (!(error instanceof ApiRequestError)) return false
  return error.status === undefined || error.status === 404 || error.status === 502
}

export async function fetchProfessionalAgenda(date: string): Promise<ProfessionalAgendaResult> {
  try {
    const { data } = await axiosInstance.get<ProfessionalAppointment[]>(
      '/api/professionals/me/agenda',
      { params: { date } },
    )
    return { appointments: data, source: 'api' }
  } catch (error) {
    if (!canUseDemoFallback(error)) throw error
    return { appointments: createDemoProfessionalAgenda(date), source: 'demo' }
  }
}

export async function saveClinicalAttention(
  appointmentId: string,
  update: ClinicalAttentionUpdate,
): Promise<SaveClinicalAttentionResult> {
  try {
    const { data } = await axiosInstance.patch<Partial<ProfessionalAppointment>>(
      `/api/appointments/${encodeURIComponent(appointmentId)}/clinical-attention`,
      update,
    )
    return { updates: data, source: 'api' }
  } catch (error) {
    if (!canUseDemoFallback(error)) throw error
    return { updates: {}, source: 'demo' }
  }
}
