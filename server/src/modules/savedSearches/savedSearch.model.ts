import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'

const savedSearchSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    query: { type: String, required: true },
    location: { type: String, default: '' },
    remoteOnly: { type: Boolean, default: false },
    sources: [String],
    notifyEmail: { type: Boolean, default: false },
    lastRunAt: { type: Date, default: null },
  },
  // `query` is also a Mongoose method name; the field is safe on documents.
  { timestamps: true, suppressReservedKeysWarning: true },
)
savedSearchSchema.index({ userId: 1, createdAt: -1 })

const searchMatchSchema = new Schema(
  {
    savedSearchId: { type: Schema.Types.ObjectId, ref: 'SavedSearch', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    seen: { type: Boolean, default: false },
  },
  { timestamps: true },
)
// A repeated run can never create the same match twice.
searchMatchSchema.index({ savedSearchId: 1, jobId: 1 }, { unique: true })
searchMatchSchema.index({ savedSearchId: 1, seen: 1, createdAt: -1, _id: -1 })

export const SavedSearch = model('SavedSearch', savedSearchSchema)
export const SearchMatch = model('SearchMatch', searchMatchSchema)
export type SavedSearchDocument = HydratedDocument<InferSchemaType<typeof savedSearchSchema>>
