import { useCallback, useEffect, useState } from 'react'
import { createMedicalRecord, fetchMedicalHistory } from '../services/medicalHistoryService'
import type { MedicalRecord, MedicalRecordFormValues } from '../types/medicalHistory'

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  return 'No se pudo completar la operación. Inténtalo nuevamente.'
}

export function useMedicalHistory(patientId: string) {
  const [records, setRecords] = useState<MedicalRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const requestRecords = useCallback(() => fetchMedicalHistory(patientId), [patientId])

  useEffect(() => {
    let isCurrent = true

    requestRecords()
      .then((loadedRecords) => {
        if (!isCurrent) return
        setRecords(loadedRecords)
        setError(null)
      })
      .catch((requestError: unknown) => {
        if (!isCurrent) return
        setError(errorMessage(requestError))
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [requestRecords])

  const refresh = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const loadedRecords = await requestRecords()
      setRecords(loadedRecords)
      return true
    } catch (requestError) {
      setError(errorMessage(requestError))
      return false
    } finally {
      setIsLoading(false)
    }
  }, [requestRecords])

  const saveRecord = useCallback(
    async (values: MedicalRecordFormValues) => {
      setIsSaving(true)
      setError(null)

      try {
        const createdRecord = await createMedicalRecord(patientId, values)
        const refreshed = await refresh()
        if (!refreshed) {
          setRecords((currentRecords) => [
            createdRecord,
            ...currentRecords.filter((record) => record.id !== createdRecord.id),
          ])
          setError('El registro se guardó, pero no se pudo actualizar el historial. Intenta recargarlo.')
        }
        return true
      } catch (requestError) {
        setError(errorMessage(requestError))
        return false
      } finally {
        setIsSaving(false)
      }
    },
    [patientId, refresh],
  )

  return { records, isLoading, isSaving, error, refresh, saveRecord }
}
