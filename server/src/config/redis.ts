import { Redis } from 'ioredis'
import type { Logger } from 'pino'

export function createRedis(url: string, logger: Logger) {
  // Fail commands fast while Redis is down instead of queueing them; the client keeps
  // reconnecting on its own. A Redis outage must not take the API down (spec section 7).
  const redis = new Redis(url, { enableOfflineQueue: false, maxRetriesPerRequest: 1 })
  redis.on('error', (error) => logger.warn({ err: error }, 'Redis error'))
  return redis
}
