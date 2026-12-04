import { Redis, type RedisOptions } from 'ioredis'
import type { Logger } from 'pino'

/**
 * BullMQ gets its own connections. A worker must wait through an outage, which BullMQ
 * requires (`maxRetriesPerRequest: null`). The API must fail fast instead.
 */
export function createQueueConnection(url: string, role: 'api' | 'worker', logger: Logger) {
  const options: RedisOptions =
    role === 'worker'
      ? { maxRetriesPerRequest: null }
      : { maxRetriesPerRequest: 1, enableOfflineQueue: false }
  const redis = new Redis(url, options)
  redis.on('error', (error) => logger.warn({ err: error }, 'Queue Redis error'))
  return redis
}

/** Adding to a queue while Redis is away can hang, so check first. */
export function assertConnected(redis: Redis) {
  if (redis.status !== 'ready') throw new Error('Queue Redis is not connected')
}
