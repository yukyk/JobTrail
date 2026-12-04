import { Queue, type Job } from 'bullmq'
import type { Redis } from 'ioredis'
import type { SendMail } from '../config/mailer.js'
import type { Source } from '../modules/jobs/providers/types.js'
import type { createSearchService } from '../modules/jobs/search.service.js'
import { SavedSearch } from '../modules/savedSearches/savedSearch.model.js'
import { runMatching } from '../modules/savedSearches/savedSearches.service.js'
import { User } from '../modules/users/user.model.js'

export const SAVED_SEARCH_QUEUE = 'saved-searches'

export interface SavedSearchJob {
  savedSearchId?: string
}

export const createSavedSearchQueue = (connection: Redis) =>
  new Queue<SavedSearchJob>(SAVED_SEARCH_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 60_000 },
      // Kept for two days so that today's job IDs stay taken.
      removeOnComplete: { age: 2 * 86_400 },
      removeOnFail: { age: 7 * 86_400 },
    },
  })

export const scheduleDailyRun = (queue: Queue<SavedSearchJob>, pattern: string) =>
  queue.upsertJobScheduler('daily', { pattern }, { name: 'run-all' })

/** One job per search, so one failure retries alone. The date stops a second run today. */
export async function fanOut(queue: Pick<Queue<SavedSearchJob>, 'addBulk'>) {
  const today = new Date().toISOString().slice(0, 10)
  const searches = await SavedSearch.find().select('_id').lean()
  await queue.addBulk(
    searches.map(({ _id }) => ({
      name: 'run',
      data: { savedSearchId: String(_id) },
      opts: { jobId: `run-${String(_id)}-${today}` },
    })),
  )
  return searches.length
}

interface RunDependencies {
  search: ReturnType<typeof createSearchService>
  sendMail: SendMail
  clientOrigin: string
}

export async function runSavedSearch(
  savedSearchId: string,
  { search, sendMail, clientOrigin }: RunDependencies,
) {
  const saved = await SavedSearch.findById(savedSearchId)
  if (!saved) return 0
  // Pulls fresh listings from the sources into the database, within their limits.
  await search(
    {
      q: saved.get('query') as string,
      location: saved.location || undefined,
      remote: saved.remoteOnly,
      sources: saved.sources as Source[],
    },
    1,
  )
  const added = await runMatching(saved)
  if (added > 0 && saved.notifyEmail) {
    const user = await User.findById(saved.userId)
    if (user) {
      const jobs = added === 1 ? '1 new job' : `${added} new jobs`
      await sendMail({
        to: user.email,
        subject: `${jobs} for "${saved.name}"`,
        text: `Your saved search "${saved.name}" found ${jobs}:\n${clientOrigin}/app/saved-searches`,
      })
    }
  }
  return added
}

export function processSavedSearchJob(queue: Queue<SavedSearchJob>, deps: RunDependencies) {
  return async (job: Job<SavedSearchJob>) =>
    job.data.savedSearchId ? runSavedSearch(job.data.savedSearchId, deps) : fanOut(queue)
}
