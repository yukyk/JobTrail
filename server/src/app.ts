import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import { errorHandler, notFound } from './middleware/error.js'
import { genRequestId } from './middleware/requestId.js'
import { healthRoutes, type HealthChecks } from './modules/health/health.routes.js'

interface AppDependencies {
  logger: Logger
  allowedOrigins: string[]
  checks: HealthChecks
}

/** Dependencies are passed in, so tests can run the app without Mongo or Redis. */
export function createApp({ logger, allowedOrigins, checks }: AppDependencies) {
  const app = express()

  app.use(pinoHttp({ logger, genReqId: genRequestId }))
  app.use(helmet())
  app.use(cors({ origin: allowedOrigins, credentials: true }))
  app.use(express.json({ limit: '100kb' }))

  app.use('/api/v1', healthRoutes(checks))

  app.use(notFound)
  app.use(errorHandler)

  return app
}
