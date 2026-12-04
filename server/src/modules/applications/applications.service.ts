import { isValidObjectId, Types } from 'mongoose'
import { AppError } from '../../middleware/error.js'
import { decodeCursor, encodeCursor } from '../../utils/cursor.js'
import { Job } from '../jobs/job.model.js'
import { Application } from './application.model.js'
import type { CreateInput, ListInput, UpdateInput } from './applications.schemas.js'
import { ALLOWED_TRANSITIONS, APPLICATION_STATUSES, type ApplicationStatus } from './status.js'

const missing = () => new AppError(404, 'NOT_FOUND', 'Application not found.')

/** Someone else's record is reported as missing, so its existence is not revealed. */
export async function findOwned(userId: string, id: string) {
  const application = isValidObjectId(id) ? await Application.findOne({ _id: id, userId }) : null
  if (!application) throw missing()
  return application
}

async function snapshot(input: CreateInput) {
  if (!input.jobId) {
    const { title, company, url, location } = input
    return { title, company, url, location }
  }
  const job = await Job.findById(input.jobId)
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Job not found.')
  return {
    jobId: job._id,
    title: job.title,
    company: job.company,
    url: job.sources[0]?.url,
    location: job.location,
  }
}

export async function createApplication(userId: string, input: CreateInput) {
  const { jobId } = input
  if (jobId) {
    const existing = await Application.findOne({ userId, jobId })
    if (existing) return { application: existing, created: false }
  }
  try {
    const application = await Application.create({
      ...(await snapshot(input)),
      userId,
      statusHistory: [{ from: null, to: 'saved', at: new Date() }],
    })
    return { application, created: true }
  } catch (error) {
    // Two saves at once: the unique index let only one through, so return that one.
    if (!jobId || (error as { code?: number }).code !== 11000) throw error
    const application = await Application.findOne({ userId, jobId })
    if (!application) throw error
    return { application, created: false }
  }
}

export async function listApplications(userId: string, { status, limit, cursor }: ListInput) {
  const after = cursor ? decodeCursor(cursor) : null
  const found = await Application.find({
    userId,
    ...(status && { status }),
    ...(after && {
      $or: [
        { updatedAt: { $lt: after.sortValue } },
        { updatedAt: after.sortValue, _id: { $lt: after.id } },
      ],
    }),
  })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(limit + 1)

  const applications = found.slice(0, limit)
  const last = applications.at(-1)
  return {
    applications,
    nextCursor: found.length > limit && last ? encodeCursor(last.updatedAt, last.id) : null,
  }
}

export async function updateApplication(userId: string, id: string, patch: UpdateInput) {
  const current = await findOwned(userId, id)
  const { status: next, followUpAt, ...details } = patch
  const changes: Record<string, unknown> = { ...details }
  if (followUpAt !== undefined) changes.followUpAt = followUpAt && new Date(followUpAt)

  const from = current.status as ApplicationStatus
  const moving = next !== undefined && next !== from
  if (moving) {
    if (!ALLOWED_TRANSITIONS[from].includes(next)) {
      throw new AppError(400, 'INVALID_TRANSITION', 'That status change is not allowed.')
    }
    changes.status = next
    if (next === 'applied' && !current.appliedAt) changes.appliedAt = new Date()
  }

  const updated = await Application.findOneAndUpdate(
    // The write applies only if the status is still the one that was just checked.
    { _id: id, userId, ...(moving && { status: from }) },
    {
      $set: changes,
      ...(moving && { $push: { statusHistory: { from, to: next, at: new Date() } } }),
    },
    { returnDocument: 'after' },
  )
  if (!updated) {
    throw new AppError(409, 'CONFLICT', 'This application changed meanwhile. Please try again.')
  }
  return updated
}

export async function addNote(userId: string, id: string, text: string) {
  const application = isValidObjectId(id)
    ? await Application.findOneAndUpdate(
        { _id: id, userId },
        { $push: { notes: { text, at: new Date() } } },
        { returnDocument: 'after' },
      )
    : null
  if (!application) throw missing()
  return application
}

export async function removeApplication(userId: string, id: string) {
  await (await findOwned(userId, id)).deleteOne()
}

export async function summarize(userId: string) {
  // Aggregations skip Mongoose's casting, so the id is converted here.
  const rows = await Application.aggregate<{ _id: ApplicationStatus; count: number }>([
    { $match: { userId: new Types.ObjectId(userId) } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ])
  const counts = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<
    ApplicationStatus,
    number
  >
  for (const row of rows) counts[row._id] = row.count
  return counts
}
