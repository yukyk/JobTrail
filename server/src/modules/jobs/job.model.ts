import { model, Schema } from 'mongoose'

const sourceSchema = new Schema(
  {
    source: { type: String, required: true },
    externalId: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false },
)

const jobSchema = new Schema({
  dedupeKey: { type: String, required: true, unique: true },
  sources: { type: [sourceSchema], required: true },
  title: { type: String, required: true },
  company: { type: String, required: true },
  location: { type: String, default: '' },
  remote: { type: Boolean, default: false },
  description: { type: String, default: '' },
  salaryMin: { type: Number, default: null },
  salaryMax: { type: Number, default: null },
  salaryCurrency: { type: String, default: null },
  tags: [String],
  postedAt: { type: Date, required: true },
  fetchedAt: { type: Date, required: true },
})

// A sharded collection can only enforce uniqueness on indexes that start with the shard key
// (dedupeKey), so on a sharded cluster this one cannot be unique. See docs/sharding.md.
jobSchema.index(
  { 'sources.source': 1, 'sources.externalId': 1 },
  { unique: process.env.MONGO_SHARDED !== 'true', sparse: true },
)
jobSchema.index({ postedAt: -1, _id: -1 })

export const Job = model('Job', jobSchema)
