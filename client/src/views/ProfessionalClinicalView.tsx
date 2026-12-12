import { useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  X,
} from 'lucide-react'
import { AdminHeader } from '../components/admin/AdminHeader'
import { AdminSidebar } from '../components/admin/AdminSidebar'
import { useProfessionalAgenda } from '../hooks/useProfessionalAgenda'
import type { ProfessionalAppointment, ProfessionalAppointmentStatus } from '../types/professionalAgenda'
import type { UserProfile } from '../types/access'

type ProfessionalClinicalViewProps = {
  professional: UserProfile
  onLogout: () => void
}

const statusClassNames: Record<ProfessionalAppointmentStatus, string> = {
  Finalizada: 'bg-[#e4f4ef] text-[#25866f]',
  'En consulta': 'bg-[#e2f3ef] text-[#25866f]',
  'En espera': 'bg-[#fbefdc] text-[#b87924]',
  Confirmada: 'bg-[#e8f0fb] text-[#4c7fc0]',
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('es') ?? '')
    .join('')
}

function getCurrentTime() {
  return new Intl.DateTimeFormat('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date())
}

function shiftDate(date: string, days: number) {
  const shiftedDate = new Date(`${date}T12:00:00`)
  shiftedDate.setDate(shiftedDate.getDate() + days)
  const year = shiftedDate.getFullYear()
  const month = String(shiftedDate.getMonth() + 1).padStart(2, '0')
  const day = String(shiftedDate.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function capitalize(value: string) {
  return value.charAt(0).toLocaleUpperCase('es') + value.slice(1).replace('.', '')
}

function formatAgendaDate(date: string) {
  const parsedDate = new Date(`${date}T12:00:00`)
  if (Number.isNaN(parsedDate.getTime())) return date

  const weekday = new Intl.DateTimeFormat('es-CL', { weekday: 'short' }).format(parsedDate)
  const day = new Intl.DateTimeFormat('es-CL', { day: '2-digit' }).format(parsedDate)
  const month = new Intl.DateTimeFormat('es-CL', { month: 'short' }).format(parsedDate)
  return `${capitalize(weekday)}, ${day} ${capitalize(month)}`
}

function getPatientHeading(appointment: ProfessionalAppointment) {
  return `${appointment.patient.age} años · RUT ${appointment.patient.rut}`
}

function PatientFileDialog({
  appointment,
  onClose,
}: {
  appointment: ProfessionalAppointment
  onClose: () => void
}) {
  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 grid place-items-center bg-[#102d2a]/45 p-4"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="patient-file-title"
        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.13em] text-[#25887b]">FICHA DEL PACIENTE</p>
            <h2 id="patient-file-title" className="mt-1 text-xl font-semibold text-[#293b37]">
              {appointment.patient.fullName}
            </h2>
            <p className="mt-1 text-sm text-[#71807b]">{getPatientHeading(appointment)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-[#71807b] hover:bg-[#f1f6f4]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5 rounded-xl border border-[#f0dfc5] bg-[#fbf4e9] p-4">
          <p className="text-xs font-bold text-[#9b6828]">Antecedentes relevantes</p>
          <p className="mt-1 text-sm leading-6 text-[#705c40]">
            {appointment.patient.relevantHistory.join(' · ') || 'Sin antecedentes relevantes registrados.'}
          </p>
        </div>
        <div className="mt-4 rounded-xl border border-[#e5ece9] p-4">
          <p className="text-xs font-bold text-[#71807b]">ATENCIÓN DE HOY</p>
          <p className="mt-1 text-sm font-semibold text-[#344440]">{appointment.consultationType}</p>
          <p className="mt-1 text-sm text-[#71807b]">{appointment.reason}</p>
        </div>
      </section>
    </div>
  )
}

export function ProfessionalClinicalView({
  professional,
  onLogout,
}: ProfessionalClinicalViewProps) {
  const {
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
    updateLocalAppointment,
  } = useProfessionalAgenda()
  const [isPatientFileOpen, setIsPatientFileOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const appointment = selectedAppointment
    if (!appointment || appointment.status === 'Finalizada' || isSaving) return

    setFormError(null)
    const commonUpdate = {
      reason: appointment.reason.trim(),
      observations: appointment.observations.trim(),
      diagnosis: appointment.diagnosis.trim(),
      indication: appointment.indication.trim(),
    }

    if (appointment.status !== 'En consulta') {
      await saveAttention(appointment.id, {
        ...commonUpdate,
        status: 'En consulta',
        startedAt: appointment.startedAt ?? getCurrentTime(),
      })
      return
    }

    if (!commonUpdate.diagnosis || !commonUpdate.indication) {
      setFormError('Completa el diagnóstico y la indicación antes de guardar la atención.')
      return
    }

    await saveAttention(appointment.id, {
      ...commonUpdate,
      status: 'Finalizada',
      startedAt: appointment.startedAt ?? getCurrentTime(),
    })
  }

  function updateField(field: 'reason' | 'observations' | 'diagnosis' | 'indication', value: string) {
    if (!selectedAppointment) return
    updateLocalAppointment(selectedAppointment.id, { [field]: value })
    setFormError(null)
  }

  const isCurrentAppointmentInProgress = selectedAppointment?.status === 'En consulta'
  const isCurrentAppointmentFinished = selectedAppointment?.status === 'Finalizada'
  let actionLabel = 'Iniciar atención'
  if (isSaving) actionLabel = 'Guardando...'
  else if (isCurrentAppointmentInProgress) actionLabel = 'Guardar atención'
  else if (isCurrentAppointmentFinished) actionLabel = 'Atención finalizada'

  return (
    <div className="min-h-screen bg-[#f3f6fa] text-[#283432] lg:pl-[200px]">
      <AdminSidebar
        administrator={professional}
        onLogout={onLogout}
        activePage="agenda"
        onSelectPage={() => undefined}
        compact
      />

      <div className="min-h-screen">
        <AdminHeader roleTitle="Profesional de salud" />

        <main className="mx-auto max-w-[1600px] px-5 py-6 sm:px-8 sm:py-6 lg:px-6">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#25887b]">MI AGENDA</p>
              <h1 className="mt-1 text-[22px] font-medium leading-tight text-[#263a37]">
                Buenos días, {professional.name}
              </h1>
              <p className="mt-2 text-xs text-[#7b8985]">
                Estas son tus atenciones para hoy.
              </p>
            </div>

            <div
              aria-label="Seleccionar fecha de agenda"
              className="inline-flex min-h-10 items-center justify-between gap-2 self-start rounded-lg border border-[#dce5e2] bg-white p-1 shadow-sm sm:self-auto"
            >
              <button
                type="button"
                aria-label="Día anterior"
                onClick={() => changeDate(shiftDate(selectedDate, -1))}
                disabled={isLoading || isSaving}
                className="grid size-8 place-items-center rounded-md text-[#71807b] transition hover:bg-[#f1f6f4] hover:text-[#147a72]"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span className="min-w-[94px] text-center text-xs font-semibold text-[#344440]">
                {formatAgendaDate(selectedDate)}
              </span>
              <button
                type="button"
                aria-label="Día siguiente"
                onClick={() => changeDate(shiftDate(selectedDate, 1))}
                disabled={isLoading || isSaving}
                className="grid size-8 place-items-center rounded-md text-[#71807b] transition hover:bg-[#f1f6f4] hover:text-[#147a72]"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.55fr)]">
            <section
              aria-labelledby="daily-agenda-title"
              className="overflow-hidden rounded-xl border border-[#dfe8e5] bg-white shadow-sm"
            >
              <header className="flex items-center justify-between gap-3 border-b border-[#e8eeec] px-4 py-4 sm:px-5">
                <h2 id="daily-agenda-title" className="text-[11px] font-bold tracking-[0.12em] text-[#87948f]">
                  AGENDA DEL DÍA
                </h2>
                <span className="rounded-full bg-[#e6f4f0] px-3 py-1.5 text-[11px] font-bold text-[#348d7a]">
                  {appointments.length} atenciones
                </span>
              </header>

              {isLoading && (
                <p role="status" className="px-5 py-10 text-center text-sm text-[#71807b]">
                  Cargando agenda...
                </p>
              )}

              {!isLoading && appointments.length === 0 && (
                <p className="px-5 py-10 text-center text-sm text-[#71807b]">
                  No hay atenciones para esta fecha.
                </p>
              )}

              {!isLoading && appointments.length > 0 && (
                <ol className="max-h-[420px] divide-y divide-[#edf1ef] overflow-y-auto">
                  {appointments.map((appointment) => {
                    const isSelected = selectedAppointmentId === appointment.id
                    return (
                      <li key={appointment.id}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          disabled={isSaving}
                          onClick={() => {
                            selectAppointment(appointment.id)
                            setFormError(null)
                          }}
                          className={`grid min-h-[82px] w-full grid-cols-[44px_16px_minmax(0,1fr)] items-center gap-2.5 px-4 py-3 text-left transition sm:px-5 ${
                            isSelected ? 'bg-[#edf7f4]' : 'bg-white hover:bg-[#f8fbfa]'
                          }`}
                        >
                          <time className="text-[11px] font-medium tabular-nums text-[#52615d]">
                            {appointment.time}
                          </time>
                          <span
                            className={`grid size-3.5 place-items-center rounded-full border-2 ${
                              isSelected
                                ? 'border-[#309581] bg-white after:size-1.5 after:rounded-full after:bg-[#309581] after:content-[""]'
                                : 'border-[#bfd0cb] bg-white'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center justify-between gap-2">
                              <span className="truncate text-[13px] font-bold text-[#344440]">
                                {appointment.patient.fullName}
                              </span>
                              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${statusClassNames[appointment.status]}`}>
                                {appointment.status}
                              </span>
                            </span>
                            <span className="mt-1 block truncate text-[11px] text-[#85928d]">
                              {appointment.consultationType} · {appointment.box}
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>

            <section
              aria-labelledby="current-patient-title"
              className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#dfe8e5] bg-white shadow-sm"
            >
              {!selectedAppointment && (
                <div className="grid min-h-[360px] place-items-center p-8 text-center">
                  <p className="max-w-sm text-sm text-[#71807b]">
                    Selecciona una atención de la agenda para ver los datos del paciente.
                  </p>
                </div>
              )}

              {selectedAppointment && (
                <>
                  <div className="flex flex-col gap-4 border-b border-[#e8eeec] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e7edf7] text-[11px] font-bold text-[#527097]">
                        {getInitials(selectedAppointment.patient.fullName)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold tracking-[0.14em] text-[#309581]">
                          PACIENTE ACTUAL
                        </p>
                        <h2 id="current-patient-title" className="mt-1 truncate text-sm font-semibold text-[#344440]">
                          {selectedAppointment.patient.fullName}
                        </h2>
                        <p className="mt-1 text-[10px] text-[#8a9692]">
                          {getPatientHeading(selectedAppointment)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPatientFileOpen(true)}
                      className="min-h-9 shrink-0 rounded-lg border border-[#d6e0dd] bg-white px-4 text-xs font-semibold text-[#52615d] transition hover:bg-[#f5f8f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#147a72]"
                    >
                      Ver ficha
                    </button>
                  </div>

                  <div className="flex-1 px-4 py-4 sm:px-5">
                    <div className="mb-4 flex items-start gap-3 rounded-lg border border-[#f2e6d3] bg-[#fbf4e9] px-3.5 py-3">
                      <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[#ad762f]" aria-hidden="true" />
                      <div>
                        <p className="text-[10px] font-bold text-[#9b6828]">Antecedente relevante</p>
                        <p className="mt-1 text-[11px] leading-5 text-[#826d4f]">
                          {selectedAppointment.patient.relevantHistory.join(' · ') ||
                            'Sin antecedentes relevantes registrados.'}
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-3">
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-semibold text-[#64716d]">
                          Motivo de consulta
                        </span>
                        <input
                          value={selectedAppointment.reason}
                          onChange={(event) => updateField('reason', event.target.value)}
                          disabled={isCurrentAppointmentFinished || isSaving}
                          className="h-10 w-full rounded-lg border border-[#d9e3e0] bg-white px-3 text-[11px] text-[#45534f] outline-none focus:border-[#25887b] focus:ring-4 focus:ring-[#25887b]/10 disabled:bg-[#f7f9f8]"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-semibold text-[#64716d]">
                          Observaciones clínicas
                        </span>
                        <textarea
                          rows={3}
                          value={selectedAppointment.observations}
                          onChange={(event) => updateField('observations', event.target.value)}
                          disabled={isCurrentAppointmentFinished || isSaving}
                          placeholder="Registra hallazgos, evolución y antecedentes..."
                          className="w-full resize-y rounded-lg border border-[#d9e3e0] bg-white px-3 py-2.5 text-[11px] leading-5 text-[#45534f] outline-none placeholder:text-[#9aa5a1] focus:border-[#25887b] focus:ring-4 focus:ring-[#25887b]/10 disabled:bg-[#f7f9f8]"
                        />
                      </label>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-semibold text-[#64716d]">
                            Diagnóstico
                          </span>
                          <input
                            value={selectedAppointment.diagnosis}
                            onChange={(event) => updateField('diagnosis', event.target.value)}
                            disabled={isCurrentAppointmentFinished || isSaving}
                            placeholder="Buscar diagnóstico"
                            className="h-10 w-full rounded-lg border border-[#d9e3e0] bg-white px-3 text-[11px] text-[#45534f] outline-none placeholder:text-[#9aa5a1] focus:border-[#25887b] focus:ring-4 focus:ring-[#25887b]/10 disabled:bg-[#f7f9f8]"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-semibold text-[#64716d]">
                            Indicación
                          </span>
                          <input
                            value={selectedAppointment.indication}
                            onChange={(event) => updateField('indication', event.target.value)}
                            disabled={isCurrentAppointmentFinished || isSaving}
                            placeholder="Tratamiento o indicación"
                            className="h-10 w-full rounded-lg border border-[#d9e3e0] bg-white px-3 text-[11px] text-[#45534f] outline-none placeholder:text-[#9aa5a1] focus:border-[#25887b] focus:ring-4 focus:ring-[#25887b]/10 disabled:bg-[#f7f9f8]"
                          />
                        </label>
                      </div>

                      {(formError || feedback) && (
                        <p
                          role={formError ? 'alert' : 'status'}
                          className={`text-xs ${formError ? 'text-red-700' : 'text-[#348d7a]'}`}
                        >
                          {formError || feedback}
                        </p>
                      )}

                      <footer className="flex flex-col gap-3 border-t border-[#e8eeec] pt-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="inline-flex items-center gap-2 text-[10px] text-[#8a9692]">
                          <Clock3 size={15} aria-hidden="true" />
                          {selectedAppointment.startedAt
                            ? `Iniciada ${selectedAppointment.startedAt}`
                            : 'Atención sin iniciar'}
                        </p>
                        <button
                          type="submit"
                          disabled={isSaving || isCurrentAppointmentFinished}
                          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#d3dfdc] bg-white px-4 text-xs font-semibold text-[#40504b] shadow-sm transition hover:bg-[#f7faf9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#147a72] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {actionLabel}
                        </button>
                      </footer>
                    </form>
                  </div>
                </>
              )}
            </section>
          </div>
        </main>
      </div>

      {isPatientFileOpen && selectedAppointment && (
        <PatientFileDialog
          appointment={selectedAppointment}
          onClose={() => setIsPatientFileOpen(false)}
        />
      )}
    </div>
  )
}
