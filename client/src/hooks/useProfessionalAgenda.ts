import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchProfessionalAgenda, saveClinicalAttention } from '../services/professionalAgendaService'
import type {
  ClinicalAttentionUpdate,
  ProfessionalAppointment,
  ProfessionalAgendaSource,
} from '../types/professionalAgenda'

function getLocalDateValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayLocalDate() {
  return getLocalDateValue(new Date())
}

function requestErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  return 'No se pudo completar la operación. Inténtalo nuevamente.'
}

function getDefaultAppointmentId(appointments: ProfessionalAppointment[]) {
  const inConsultation = appointments.find((appointment) => appointment.status === 'En consulta')
  if (inConsultation) return inConsultation.id
  return appointments[0]?.id ?? null
}

export function useProfessionalAgenda() {
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate)
  const [appointments, setAppointments] = useState<ProfessionalAppointment[]>([])
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null)
  const [source, setSource] = useState<ProfessionalAgendaSource>('demo')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const requestId = useRef(0)
  const demoAgendaCache = useRef(new Map<string, ProfessionalAppointment[]>())

  useEffect(() => {
    const currentRequestId = ++requestId.current

    fetchProfessionalAgenda(selectedDate)
      .then((result) => {
        if (requestId.current !== currentRequestId) return
        const loadedAppointments = result.source === 'demo'
          ? demoAgendaCache.current.get(selectedDate) ?? result.appointments
          : result.appointments
        if (result.source === 'demo' && !demoAgendaCache.current.has(selectedDate)) {
          demoAgendaCache.current.set(selectedDate, loadedAppointments)
        }
        setAppointments(loadedAppointments)
        setSource(result.source)
        setSelectedAppointmentId((currentId) => {
          const stillExists = loadedAppointments.some((appointment) => appointment.id === currentId)
          if (stillExists) return currentId
          return getDefaultAppointmentId(loadedAppointments)
        })
        setError(null)
      })
      .catch((requestError: unknown) => {
        if (requestId.current !== currentRequestId) return
        setError(requestErrorMessage(requestError))
        setAppointments([])
        setSelectedAppointmentId(null)
      })
      .finally(() => {
        if (requestId.current === currentRequestId) setIsLoading(false)
      })

    return () => {
      if (requestId.current === currentRequestId) requestId.current += 1
    }
  }, [selectedDate])

  const changeDate = useCallback((date: string) => {
    setSelectedDate(date)
    setIsLoading(true)
    setError(null)
    setFeedback(null)
  }, [])

  const updateLocalAppointment = useCallback(
    (appointmentId: string, update: Partial<ProfessionalAppointment>) => {
      setError(null)
      setFeedback(null)
      setAppointments((currentAppointments) => {
        const updatedAppointments = currentAppointments.map((appointment) =>
          appointment.id === appointmentId ? { ...appointment, ...update } : appointment,
        )
        if (source === 'demo') demoAgendaCache.current.set(selectedDate, updatedAppointments)
        return updatedAppointments
      })
    },
    [selectedDate, source],
  )

  const saveAttention = useCallback(
    async (appointmentId: string, update: ClinicalAttentionUpdate) => {
      setIsSaving(true)
      setError(null)
      setFeedback(null)

      try {
        const result = await saveClinicalAttention(appointmentId, update)
        updateLocalAppointment(appointmentId, { ...update, ...result.updates })
        setSource(result.source)
        if (result.source === 'demo') {
          demoAgendaCache.current.set(
            selectedDate,
            appointments.map((appointment) =>
              appointment.id === appointmentId
                ? { ...appointment, ...update, ...result.updates }
                : appointment,
            ),
          )
        }
        setFeedback(
          result.source === 'demo'
            ? 'Atención guardada en esta sesión.'
            : 'Atención guardada correctamente.',
        )
        return true
      } catch (requestError) {
        setError(requestErrorMessage(requestError))
        return false
      } finally {
        setIsSaving(false)
      }
    },
    [appointments, selectedDate, updateLocalAppointment],
  )

  const selectedAppointment =
    appointments.find((appointment) => appointment.id === selectedAppointmentId) ?? null
  const selectAppointment = useCallback((appointmentId: string) => {
    setSelectedAppointmentId(appointmentId)
    setError(null)
    setFeedback(null)
  }, [])

  return {
    appointments,
    changeDate,
    error,
    feedback,
    isLoading,
    isSaving,
    saveAttention,
    selectedAppointment,
    selectedAppointmentId,
    selectedDate,
    selectAppointment,
    source,
    updateLocalAppointment,
  }
}
