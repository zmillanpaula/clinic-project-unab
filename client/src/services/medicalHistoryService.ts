import { axiosInstance } from './axiosInstance'
import type { CreateMedicalRecordRequest, MedicalRecord } from '../types/medicalHistory'

export async function fetchMedicalHistory(patientId: string) {
  const { data } = await axiosInstance.get<MedicalRecord[]>(
    `/api/patients/${encodeURIComponent(patientId)}/medical-records`,
  )
  return data
}

export async function createMedicalRecord(
  patientId: string,
  values: CreateMedicalRecordRequest,
) {
  const { data } = await axiosInstance.post<MedicalRecord>(
    `/api/patients/${encodeURIComponent(patientId)}/medical-records`,
    values,
  )
  return data
}
