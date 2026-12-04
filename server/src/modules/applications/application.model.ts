import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { APPLICATION_STATUSES } from './status.js'

const noteSchema = new Schema(
  { text: { type: String, required: true }, at: { type: Date, required: true } },
  { _id: false },
)

const changeSchema = new Schema(
  {
    from: { type: String, enum: [...APPLICATION_STATUSES, null], default: null },
    to: { type: String, enum: APPLICATION_STATUSES, required: true },
    at: { type: Date, required: true },
  },
  { _id: false },
)

const applicationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
    // A copy of the job, so the record survives it and manual entries work the same way.
    title: { type: String, required: true },
    company: { type: String, required: true },
    url: { type: String, default: null },
    location: { type: String, default: null },
    status: { type: String, enum: APPLICATION_STATUSES, default: 'saved' },
    appliedAt: { type: Date, default: null },
    followUpAt: { type: Date, default: null },
    resumeVersion: { type: String, default: null },
    contact: { type: String, default: null },
    notes: [noteSchema],
    statusHistory: [changeSchema],
  },
  { timestamps: true },
)

// One record per saved job per user. Manual entries have no jobId and are not limited.
applicationSchema.index(
  { userId: 1, jobId: 1 },
  { unique: true, partialFilterExpression: { jobId: { $exists: true } } },
)
applicationSchema.index({ userId: 1, status: 1, updatedAt: -1 })
applicationSchema.index({ userId: 1, updatedAt: -1, _id: -1 })
applicationSchema.index({ followUpAt: 1 })

export const Application = model('Application', applicationSchema)
export type ApplicationDocument = HydratedDocument<InferSchemaType<typeof applicationSchema>>
