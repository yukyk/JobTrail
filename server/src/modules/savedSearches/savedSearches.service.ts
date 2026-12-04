import { isValidObjectId } from 'mongoose'
import { AppError } from '../../middleware/error.js'
import { decodeCursor, encodeCursor } from '../../utils/cursor.js'
import { Job } from '../jobs/job.model.js'
import type { Source } from '../jobs/providers/types.js'
import { findIds } from '../jobs/search.service.js'
import { SavedSearch, SearchMatch, type SavedSearchDocument } from './savedSearch.model.js'
import type { SavedSearchInput } from './savedSearches.schemas.js'

const MAX_PER_USER = 20

export async function findOwned(userId: string, id: string) {
  const search = isValidObjectId(id) ? await SavedSearch.findOne({ _id: id, userId }) : null
  if (!search) throw new AppError(404, 'NOT_FOUND', 'Saved search not found.')
  return search
}

export const listSavedSearches = (userId: string) =>
  SavedSearch.find({ userId }).sort({ createdAt: -1 })

/** Matches against jobs already stored; no provider is called. Returns how many are new. */
export async function runMatching(search: SavedSearchDocument) {
  const ids = await findIds({
    q: search.get('query') as string,
    location: search.location || undefined,
    remote: search.remoteOnly,
    sources: search.sources as Source[],
  })
  let added = 0
  if (ids.length > 0) {
    const { _id: savedSearchId, userId } = search
    // Oldest first, so the newest job gets the newest match and is listed first.
    const result = await SearchMatch.bulkWrite(
      ids.reverse().map((jobId) => ({
        updateOne: {
          filter: { savedSearchId, jobId },
          update: { $setOnInsert: { userId, seen: false } },
          upsert: true,
        },
      })),
    )
    added = result.upsertedCount
  }
  search.lastRunAt = new Date()
  await search.save()
  return added
}

export async function createSavedSearch(userId: string, input: SavedSearchInput) {
  if ((await SavedSearch.countDocuments({ userId })) >= MAX_PER_USER) {
    throw new AppError(400, 'LIMIT_REACHED', `You can keep up to ${MAX_PER_USER} saved searches.`)
  }
  const search = await SavedSearch.create({ ...input, userId })
  await runMatching(search)
  return search
}

const criteria = (search: SavedSearchDocument) =>
  JSON.stringify([search.get('query'), search.location, search.remoteOnly, [...search.sources]])

export async function updateSavedSearch(
  userId: string,
  id: string,
  patch: Partial<SavedSearchInput>,
) {
  const search = await findOwned(userId, id)
  const before = criteria(search)
  search.set(patch)
  await search.save()
  // Matches found with the old criteria would be misleading, so they are rebuilt.
  if (criteria(search) !== before) {
    await SearchMatch.deleteMany({ savedSearchId: search._id })
    await runMatching(search)
  }
  return search
}

export async function removeSavedSearch(userId: string, id: string) {
  const search = await findOwned(userId, id)
  await SearchMatch.deleteMany({ savedSearchId: search._id })
  await search.deleteOne()
}

/** Unseen first, then newest. The cursor therefore also records which group it is in. */
export async function listMatches(userId: string, id: string, limit: number, cursor?: string) {
  const { _id: savedSearchId } = await findOwned(userId, id)
  let after = {}
  if (cursor) {
    const seen = cursor[0] === '1'
    const position = decodeCursor(cursor.slice(1))
    after = {
      $or: [
        { seen, createdAt: { $lt: position.sortValue } },
        { seen, createdAt: position.sortValue, _id: { $lt: position.id } },
        ...(seen ? [] : [{ seen: true }]),
      ],
    }
  }
  const found = await SearchMatch.find({ savedSearchId, ...after })
    .sort({ seen: 1, createdAt: -1, _id: -1 })
    .limit(limit + 1)

  const page = found.slice(0, limit)
  const last = page.at(-1)
  const jobs = await Job.find({ _id: { $in: page.map((m) => m.jobId) } })
  const byId = new Map(jobs.map((job) => [job.id, job]))
  return {
    matches: page.flatMap((match) => {
      const job = byId.get(String(match.jobId))
      return job ? [{ match, job }] : []
    }),
    nextCursor:
      found.length > limit && last
        ? `${last.seen ? 1 : 0}${encodeCursor(last.createdAt, last.id)}`
        : null,
  }
}

export async function markSeen(userId: string, id: string) {
  const { _id: savedSearchId } = await findOwned(userId, id)
  await SearchMatch.updateMany({ savedSearchId, seen: false }, { seen: true })
}
