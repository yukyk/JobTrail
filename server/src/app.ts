import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import type { Cache } from './config/cache.js'
import { errorHandler, notFound } from './middleware/error.js'
import { idempotent } from './middleware/idempotency.js'
import { createRateLimiter } from './middleware/rateLimit.js'
import { genRequestId } from './middleware/requestId.js'
import { applicationRoutes } from './modules/applications/applications.routes.js'
import { authRoutes, type AuthConfig } from './modules/auth/auth.routes.js'
import { healthRoutes, type HealthChecks } from './modules/health/health.routes.js'
import { jobRoutes, type JobsConfig } from './modules/jobs/jobs.routes.js'
import { savedSearchRoutes } from './modules/savedSearches/savedSearches.routes.js'
import type { Reminders } from './queues/reminders.js'

interface AppDependencies {
  logger: Logger
  allowedOrigins: string[]
  checks: HealthChecks
  cache: Cache
  auth: AuthConfig
  jobs: Omit<JobsConfig, 'cache'>
  reminders: Reminders
}

/** Dependencies are passed in, so tests can run the app without Mongo or Redis. */
export function createApp(dependencies: AppDependencies) {
  const { logger, allowedOrigins, checks, cache, auth, jobs, reminders } = dependencies
  const app = express()
  const limit = createRateLimiter(cache, logger)

  app.use(pinoHttp({ logger, genReqId: genRequestId }))
  app.use(helmet())
  app.use(cors({ origin: allowedOrigins, credentials: true }))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  app.use('/api/v1', healthRoutes(checks))
  app.use('/api/v1', authRoutes(auth, limit, logger))
  app.use('/api/v1', jobRoutes({ ...jobs, cache }, auth.jwtSecret, limit, logger))
  app.use('/api/v1', applicationRoutes(auth.jwtSecret, idempotent(cache, logger), reminders))
  app.use('/api/v1', savedSearchRoutes(auth.jwtSecret))

  app.use(notFound)
  app.use(errorHandler)

  return app
}
