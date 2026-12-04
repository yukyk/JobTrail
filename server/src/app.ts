import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import { errorHandler, notFound } from './middleware/error.js'
import { genRequestId } from './middleware/requestId.js'
import { applicationRoutes } from './modules/applications/applications.routes.js'
import { authRoutes, type AuthConfig } from './modules/auth/auth.routes.js'
import { healthRoutes, type HealthChecks } from './modules/health/health.routes.js'
import { jobRoutes, type JobsConfig } from './modules/jobs/jobs.routes.js'

interface AppDependencies {
  logger: Logger
  allowedOrigins: string[]
  checks: HealthChecks
  auth: AuthConfig
  jobs: JobsConfig
}

/** Dependencies are passed in, so tests can run the app without Mongo or Redis. */
export function createApp({ logger, allowedOrigins, checks, auth, jobs }: AppDependencies) {
  const app = express()

  app.use(pinoHttp({ logger, genReqId: genRequestId }))
  app.use(helmet())
  app.use(cors({ origin: allowedOrigins, credentials: true }))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  app.use('/api/v1', healthRoutes(checks))
  app.use('/api/v1', authRoutes(auth, logger))
  app.use('/api/v1', jobRoutes(jobs, auth.jwtSecret, logger))
  app.use('/api/v1', applicationRoutes(auth.jwtSecret))

  app.use(notFound)
  app.use(errorHandler)

  return app
}
