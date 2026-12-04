import { createApp } from './app.js'
import { redisCache } from './config/cache.js'
import { loadEnv } from './config/env.js'
import { createLogger } from './config/logger.js'
import { createMailer } from './config/mailer.js'
import { closeMongo, connectMongo, pingMongo } from './config/mongo.js'
import { createRedis } from './config/redis.js'
import { createProviders } from './modules/jobs/providers/index.js'
import { createQueues } from './queues/index.js'

const env = loadEnv()
const logger = createLogger(env.LOG_LEVEL)

// Mongo is required, so a failed connection stops startup. Redis may come and go.
await connectMongo(env.MONGODB_URI)
const redis = createRedis(env.REDIS_URL, logger)

const cache = redisCache(redis)
const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim())
const queues = createQueues(env, createMailer(env, logger), logger)

const app = createApp({
  logger,
  allowedOrigins,
  checks: { mongo: pingMongo, redis: () => redis.ping() },
  cache,
  auth: {
    jwtSecret: env.JWT_ACCESS_SECRET,
    accessTtl: env.JWT_ACCESS_TTL,
    refreshTtlDays: env.REFRESH_TTL_DAYS,
    cookieDomain: env.COOKIE_DOMAIN,
    secureCookies: env.NODE_ENV === 'production',
    // Email links point at the first allowed origin.
    clientOrigin: allowedOrigins[0],
    sendMail: queues.sendMail,
  },
  reminders: queues.reminders,
  jobs: { providers: createProviders(env, cache) },
})

const server = app.listen(env.PORT, (error) => {
  if (error) throw error
  logger.info(`API listening on port ${env.PORT}`)
})

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`)
  server.close()
  await queues.close()
  redis.disconnect()
  await closeMongo()
  process.exit(0)
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
