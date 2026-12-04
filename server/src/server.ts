import { createApp } from './app.js'
import { loadEnv } from './config/env.js'
import { createLogger } from './config/logger.js'
import { closeMongo, connectMongo, pingMongo } from './config/mongo.js'
import { createRedis } from './config/redis.js'

const env = loadEnv()
const logger = createLogger(env.LOG_LEVEL)

// Mongo is required, so a failed connection stops startup. Redis may come and go.
await connectMongo(env.MONGODB_URI)
const redis = createRedis(env.REDIS_URL, logger)

const app = createApp({
  logger,
  allowedOrigins: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
  checks: { mongo: pingMongo, redis: () => redis.ping() },
})

const server = app.listen(env.PORT, (error) => {
  if (error) throw error
  logger.info(`API listening on port ${env.PORT}`)
})

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`)
  server.close()
  redis.disconnect()
  await closeMongo()
  process.exit(0)
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
