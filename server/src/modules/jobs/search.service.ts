import type { Logger } from 'pino'
import type { Cache } from '../../config/cache.js'
import { decodeCursor, encodeCursor } from '../../utils/cursor.js'
import { upsertJobs } from './ingest.js'
import { Job } from './job.model.js'
import { sha256 } from './normalize.js'
import type { JobProvider, ProviderQuery, Source } from './providers/types.js'

export interface SearchQuery extends ProviderQuery {
  remote?: boolean
  sources?: Source[]
}

const SEARCH_TTL = 10 * 60
const INCOMPLETE_TTL = 60
const FETCH_TTL = 6 * 60 * 60
const RETRY_TTL = 5 * 60
const PENDING_TTL = 30
const MAX_RESULTS = 200

interface CachedSearch {
  ids: string[]
  failedSources: Source[]
}

const cacheKey = ({ q = '', location = '', remote = false, sources = [] }: SearchQuery) =>
  `jobs:search:${sha256(
    JSON.stringify([q.toLowerCase(), location.toLowerCase(), remote, [...sources].sort()]),
  )}`

/** Every word must start a word in the title or company name. Descriptions are too noisy. */
function keywordFilter(q: string) {
  return q.split(/\s+/).map((word) => {
    // Escaped so user input is matched literally, never run as a pattern.
    const startsWord = { $regex: `(^|[^a-z0-9])${RegExp.escape(word)}`, $options: 'i' }
    return { $or: [{ title: startsWord }, { company: startsWord }] }
  })
}

export async function findIds({ q, location, remote, sources }: SearchQuery) {
  const jobs = await Job.find({
    ...(q && { $and: keywordFilter(q) }),
    // Escaped so user input is matched literally, never run as a pattern.
    ...(location && { location: { $regex: RegExp.escape(location), $options: 'i' } }),
    ...(remote && { remote: true }),
    ...(sources?.length && { 'sources.source': { $in: sources } }),
  })
    .sort({ postedAt: -1, _id: -1 })
    .limit(MAX_RESULTS)
    .select('_id')
    .lean()
  return jobs.map((job) => String(job._id))
}

export function createSearchService(cache: Cache, providers: JobProvider[], logger: Logger) {
  /** Returns false if this source could not contribute fresh results. */
  async function refresh(provider: JobProvider, query: SearchQuery) {
    const marker = `jobs:fetch:${provider.scope(query)}`
    // Whoever sets the marker does the fetch, so parallel searches never fetch twice.
    if (!(await cache.setIfAbsent(marker, 'pending', PENDING_TTL))) {
      return (await cache.get(marker)) === 'ok'
    }
    try {
      await upsertJobs(await provider.fetch(query))
      await cache.set(marker, 'ok', FETCH_TTL)
      return true
    } catch (error) {
      logger.warn({ err: error, source: provider.name }, 'Job source failed')
      await cache.set(marker, 'failed', RETRY_TTL)
      return false
    }
  }

  async function runSearch(query: SearchQuery): Promise<CachedSearch> {
    const key = cacheKey(query)
    try {
      const cached = await cache.get(key)
      if (cached) return JSON.parse(cached) as CachedSearch

      const selected = providers.filter((p) => !query.sources?.length || query.sources.includes(p.name))
      const outcomes = await Promise.allSettled(selected.map((p) => refresh(p, query)))
      const failedSources = selected
        .filter((_, i) => {
          const outcome = outcomes[i]
          return outcome.status === 'rejected' || !outcome.value
        })
        .map((p) => p.name)

      const result = { ids: await findIds(query), failedSources }
      await cache.set(key, JSON.stringify(result), failedSources.length ? INCOMPLETE_TTL : SEARCH_TTL)
      return result
    } catch (error) {
      // Without Redis there are no markers to protect the providers, so use stored jobs.
      logger.warn({ err: error }, 'Search cache unavailable; answering from the database')
      return { ids: await findIds(query), failedSources: [] }
    }
  }

  return async function search(query: SearchQuery, limit: number, cursor?: string) {
    const after = cursor ? decodeCursor(cursor) : null
    const { ids, failedSources } = await runSearch(query)
    const found = await Job.find({
      _id: { $in: ids },
      ...(after && {
        $or: [
          { postedAt: { $lt: after.sortValue } },
          { postedAt: after.sortValue, _id: { $lt: after.id } },
        ],
      }),
    })
      .sort({ postedAt: -1, _id: -1 })
      .limit(limit + 1)

    const jobs = found.slice(0, limit)
    const last = jobs.at(-1)
    return {
      jobs,
      nextCursor: found.length > limit && last ? encodeCursor(last.postedAt, last.id) : null,
      partial: failedSources.length > 0,
      failedSources,
    }
  }
}
