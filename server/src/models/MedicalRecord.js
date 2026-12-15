import mongoose from 'mongoose'

const requiredText = (maxlength) => ({ type: String, required: true, trim: true, maxlength })
const optionalText = (maxlength) => ({ type: String, trim: true, default: '', maxlength })

// Un registro del historial médico de un paciente (dato sensible, Ley 21.719)
const medicalRecordSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    // Si el registro nace de una atención de la agenda, queda enlazado a esa cita
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    professionalName: requiredText(120),
    specialty: requiredText(120),
    diagnosis: requiredText(1000),
    treatment: requiredText(2000),
    observations: optionalText(2000),
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc, ret) => {
        ret.patientId = String(ret.patient)
        delete ret._id
        delete ret.patient
        delete ret.appointment
        delete ret.createdBy
        return ret
      },
    },
  },
)

// Una cita genera como máximo un registro en el historial
medicalRecordSchema.index(
  { appointment: 1 },
  { unique: true, partialFilterExpression: { appointment: { $type: 'objectId' } } },
)

export const MedicalRecord = mongoose.model('MedicalRecord', medicalRecordSchema)
