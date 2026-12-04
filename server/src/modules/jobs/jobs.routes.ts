import { Router } from 'express'
import { isValidObjectId, type HydratedDocument, type InferSchemaType } from 'mongoose'
import type { Logger } from 'pino'
import type { Cache } from '../../config/cache.js'
import { requireAuth } from '../../middleware/auth.js'
import { AppError } from '../../middleware/error.js'
import type { RateLimiter } from '../../middleware/rateLimit.js'
import { Job } from './job.model.js'
import { searchQuerySchema } from './jobs.schemas.js'
import type { JobProvider } from './providers/types.js'
import { createSearchService } from './search.service.js'

export interface JobsConfig {
  cache: Cache
  providers: JobProvider[]
}

type JobDocument = HydratedDocument<InferSchemaType<(typeof Job)['schema']>>

/** Matches jobSchema in client/src/api/contract.ts. */
export const toJobResponse = (job: JobDocument) => ({
  id: job.id,
  dedupeKey: job.dedupeKey,
  sources: job.sources.map(({ source, externalId, url }) => ({ source, externalId, url })),
  title: job.title,
  company: job.company,
  location: job.location,
  remote: job.remote,
  description: job.description,
  salaryMin: job.salaryMin,
  salaryMax: job.salaryMax,
  salaryCurrency: job.salaryCurrency,
  tags: [...job.tags],
  postedAt: job.postedAt.toISOString(),
})

export function jobRoutes(
  { cache, providers }: JobsConfig,
  jwtSecret: string,
  limit: RateLimiter,
  logger: Logger,
) {
  const router = Router()
  const search = createSearchService(cache, providers, logger)
  const signedIn = requireAuth(jwtSecret)
  const searchLimit = limit({
    name: 'search',
    max: 30,
    windowSeconds: 60,
    who: (_req, res) => res.locals.userId,
  })

  router.get('/jobs/search', signedIn, searchLimit, async (req, res) => {
    const { limit, cursor, ...query } = searchQuerySchema.parse(req.query)
    const { jobs, ...page } = await search(query, limit, cursor)
    res.json({ data: jobs.map(toJobResponse), ...page })
  })

  router.get('/jobs/:id', signedIn, async (req, res) => {
    const { id } = req.params
    const job = typeof id === 'string' && isValidObjectId(id) ? await Job.findById(id) : null
    if (!job) throw new AppError(404, 'NOT_FOUND', 'Job not found.')
    res.json(toJobResponse(job))
  })

  return router
}
