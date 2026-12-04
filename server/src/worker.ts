import { Worker, type Processor } from 'bullmq'
import { redisCache } from './config/cache.js'
import { loadEnv } from './config/env.js'
import { createLogger } from './config/logger.js'
import { createMailer } from './config/mailer.js'
import { closeMongo, connectMongo } from './config/mongo.js'
import { createQueueConnection } from './config/queue.js'
import { createRedis } from './config/redis.js'
import { createProviders } from './modules/jobs/providers/index.js'
import { createSearchService } from './modules/jobs/search.service.js'
import { createEmailQueue, EMAIL_QUEUE, processEmail, queuedMailer } from './queues/email.js'
import { processReminder, REMINDER_QUEUE } from './queues/reminders.js'
import {
  createSavedSearchQueue,
  processSavedSearchJob,
  SAVED_SEARCH_QUEUE,
  scheduleDailyRun,
} from './queues/savedSearchRun.js'

const env = loadEnv()
const logger = createLogger(env.LOG_LEVEL)

await connectMongo(env.MONGODB_URI)
const redis = createRedis(env.REDIS_URL, logger)
const cache = redisCache(redis)
const connection = createQueueConnection(env.REDIS_URL, 'worker', logger)

const mailer = createMailer(env, logger)
const emails = createEmailQueue(connection)
const savedSearches = createSavedSearchQueue(connection)
const shared = {
  sendMail: queuedMailer(emails, connection, mailer, logger),
  clientOrigin: env.CLIENT_ORIGIN.split(',')[0].trim(),
}
const search = createSearchService(cache, createProviders(env, cache), logger)

function start(name: string, processor: Processor) {
  const worker = new Worker(name, processor, { connection })
  // Job data is never logged: emails can contain reset tokens.
  worker.on('completed', (job) => logger.info({ queue: name, job: job.id }, 'Job completed'))
  worker.on('failed', (job, error) =>
    logger.error(
      { queue: name, job: job?.id, attempt: job?.attemptsMade, err: error },
      'Job failed',
    ),
  )
  worker.on('error', (error) => logger.warn({ err: error, queue: name }, 'Worker error'))
  return worker
}

const workers = [
  start(EMAIL_QUEUE, processEmail(mailer)),
  start(REMINDER_QUEUE, processReminder(shared)),
  start(SAVED_SEARCH_QUEUE, processSavedSearchJob(savedSearches, { ...shared, search })),
]

// Idempotent: restarting the worker never creates a second schedule.
await scheduleDailyRun(savedSearches, env.SAVED_SEARCH_CRON)
logger.info('Worker started')

async function shutdown(signal: string) {
  logger.info(`${signal} received, finishing current jobs`)
  await Promise.allSettled(workers.map((worker) => worker.close()))
  await Promise.allSettled([emails.close(), savedSearches.close()])
  connection.disconnect()
  redis.disconnect()
  await closeMongo()
  process.exit(0)
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
