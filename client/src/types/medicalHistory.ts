export interface MedicalRecord {
  id: string
  patientId: string
  date: string
  professionalName: string
  specialty: string
  diagnosis: string
  treatment: string
  observations: string
}

export interface MedicalRecordFormValues {
  date: string
  professionalName: string
  specialty: string
  diagnosis: string
  treatment: string
  observations: string
}

export type CreateMedicalRecordRequest = MedicalRecordFormValues
