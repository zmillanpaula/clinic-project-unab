import { useState, type FormEvent } from 'react'
import {
  CalendarDays,
  ClipboardList,
  LoaderCircle,
  Plus,
  RefreshCw,
  Stethoscope,
} from 'lucide-react'
import { useMedicalHistory } from '../../hooks/useMedicalHistory'
import type { MedicalRecordFormValues } from '../../types/medicalHistory'

type MedicalHistoryPanelProps = {
  patientId: string
  patientName: string
}

function getLocalDateValue() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const today = getLocalDateValue()
const emptyForm: MedicalRecordFormValues = {
  date: today,
  professionalName: '',
  specialty: '',
  diagnosis: '',
  treatment: '',
  observations: '',
}

const inputClassName =
  'w-full rounded-lg border border-[#d6e0dd] bg-white px-3 py-2.5 text-sm text-[#344440] outline-none transition placeholder:text-[#a0aaa6] focus:border-[#25887b] focus:ring-4 focus:ring-[#25887b]/10'
const labelClassName = 'mb-1.5 block text-xs font-semibold text-[#52615d]'

function formatRecordDate(date: string) {
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00`)
    : new Date(date)

  if (Number.isNaN(parsedDate.getTime())) return date
  return new Intl.DateTimeFormat('es-CL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate)
}

export function MedicalHistoryPanel({ patientId, patientName }: MedicalHistoryPanelProps) {
  const { records, isLoading, isSaving, error, refresh, saveRecord } =
    useMedicalHistory(patientId)
  const [values, setValues] = useState<MedicalRecordFormValues>({ ...emptyForm })
  const [feedback, setFeedback] = useState<string | null>(null)

  function handleChange(field: keyof MedicalRecordFormValues, value: string) {
    setValues((currentValues) => ({ ...currentValues, [field]: value }))
    setFeedback(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)

    const requiredValues = [
      values.date,
      values.professionalName,
      values.specialty,
      values.diagnosis,
      values.treatment,
    ]
    if (requiredValues.some((value) => !value.trim())) {
      setFeedback('Completa la fecha, el profesional, la especialidad, el diagnóstico y el tratamiento.')
      return
    }

    if (values.date > today) {
      setFeedback('La fecha de atención no puede ser futura.')
      return
    }

    const wasSaved = await saveRecord({
      ...values,
      professionalName: values.professionalName.trim(),
      specialty: values.specialty.trim(),
      diagnosis: values.diagnosis.trim(),
      treatment: values.treatment.trim(),
      observations: values.observations.trim(),
    })
    if (!wasSaved) return

    setValues({ ...emptyForm })
    setFeedback('La atención se registró correctamente.')
  }

  return (
    <section
      aria-labelledby="medical-history-title"
      className="mt-6 overflow-hidden rounded-xl border border-[#e1e9e6] bg-white shadow-sm"
    >
      <header className="flex flex-col gap-3 border-b border-[#e9efed] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-xs font-bold tracking-[0.13em] text-[#147a72]">ATENCIÓN CLÍNICA</p>
          <h2 id="medical-history-title" className="mt-1 text-lg font-bold text-[#293b37]">
            Historial médico
          </h2>
          <p className="mt-1 text-sm text-[#7b8985]">Atenciones de {patientName}</p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isLoading}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-[#d6e0dd] px-3 text-sm font-semibold text-[#52615d] transition hover:bg-[#f2f6f4] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} aria-hidden="true" />
          Actualizar
        </button>
      </header>

      <div className="grid items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.9fr)]">
        <section aria-labelledby="medical-records-heading">
          <div className="mb-3 flex items-center gap-2">
            <ClipboardList size={17} className="text-[#25887b]" aria-hidden="true" />
            <h3 id="medical-records-heading" className="text-sm font-bold text-[#364743]">
              Atenciones registradas
            </h3>
          </div>

          {isLoading && (
            <p role="status" className="flex items-center gap-2 py-6 text-sm text-[#71807b]">
              <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
              Cargando historial...
            </p>
          )}

          {!isLoading && records.length === 0 && !error && (
            <p className="rounded-lg border border-dashed border-[#d6e0dd] bg-[#fbfcfc] px-4 py-7 text-center text-sm text-[#71807b]">
              Aún no hay atenciones registradas para este paciente.
            </p>
          )}

          {!isLoading && records.length > 0 && (
            <ol className="space-y-3">
              {records.map((record) => (
                <li
                  key={record.id}
                  className="rounded-lg border border-[#e7eeeb] bg-[#fbfcfc] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#edf6f3] text-[#25887b]">
                        <Stethoscope size={17} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-[#344440]">{record.diagnosis}</h4>
                        <p className="mt-1 text-xs text-[#71807b]">
                          {record.professionalName} · {record.specialty}
                        </p>
                      </div>
                    </div>
                    <time
                      dateTime={record.date}
                      className="inline-flex items-center gap-1.5 text-xs text-[#71807b]"
                    >
                      <CalendarDays size={14} aria-hidden="true" />
                      {formatRecordDate(record.date)}
                    </time>
                  </div>
                  <div className="mt-3 space-y-2 border-t border-[#e9efed] pt-3 text-sm">
                    <p>
                      <span className="font-semibold text-[#52615d]">Tratamiento e indicaciones: </span>
                      <span className="whitespace-pre-wrap text-[#64716d]">{record.treatment}</span>
                    </p>
                    {record.observations && (
                      <p>
                        <span className="font-semibold text-[#52615d]">Observaciones: </span>
                        <span className="whitespace-pre-wrap text-[#64716d]">{record.observations}</span>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#e1e9e6] bg-[#fbfcfc] p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center gap-2 border-b border-[#e9efed] pb-3">
            <Plus size={17} className="text-[#25887b]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#364743]">Registrar nueva atención</h3>
          </div>

          <div className="space-y-3.5">
            <label className="block">
              <span className={labelClassName}>Fecha de atención</span>
              <input
                type="date"
                required
                max={today}
                value={values.date}
                onChange={(event) => handleChange('date', event.target.value)}
                className={inputClassName}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label>
                <span className={labelClassName}>Profesional</span>
                <input
                  required
                  maxLength={120}
                  value={values.professionalName}
                  onChange={(event) => handleChange('professionalName', event.target.value)}
                  placeholder="Nombre del profesional"
                  className={inputClassName}
                />
              </label>
              <label>
                <span className={labelClassName}>Especialidad</span>
                <input
                  required
                  maxLength={100}
                  value={values.specialty}
                  onChange={(event) => handleChange('specialty', event.target.value)}
                  placeholder="Ej. Medicina general"
                  className={inputClassName}
                />
              </label>
            </div>
            <label className="block">
              <span className={labelClassName}>Diagnóstico</span>
              <textarea
                required
                maxLength={1000}
                rows={2}
                value={values.diagnosis}
                onChange={(event) => handleChange('diagnosis', event.target.value)}
                placeholder="Diagnóstico o motivo de atención"
                className={inputClassName}
              />
            </label>
            <label className="block">
              <span className={labelClassName}>Tratamiento e indicaciones</span>
              <textarea
                required
                maxLength={2000}
                rows={3}
                value={values.treatment}
                onChange={(event) => handleChange('treatment', event.target.value)}
                placeholder="Tratamiento, medicamentos o indicaciones"
                className={inputClassName}
              />
            </label>
            <label className="block">
              <span className={labelClassName}>Observaciones (opcional)</span>
              <textarea
                maxLength={2000}
                rows={2}
                value={values.observations}
                onChange={(event) => handleChange('observations', event.target.value)}
                placeholder="Información adicional relevante"
                className={inputClassName}
              />
            </label>
          </div>

          {(feedback || error) && (
            <p
              role={error ? 'alert' : 'status'}
              aria-live="polite"
              className={`mt-3 text-sm ${error ? 'text-red-700' : 'text-[#328057]'}`}
            >
              {error || feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#147a72] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0f625a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#147a72] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
            {isSaving ? 'Guardando atención...' : 'Guardar atención'}
          </button>
        </form>
      </div>
    </section>
  )
}
