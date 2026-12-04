import { createHash } from 'node:crypto'
import type { Request, RequestHandler, Response } from 'express'
import type { Logger } from 'pino'
import type { Cache } from '../config/cache.js'
import { AppError } from './error.js'

interface Rule {
  name: string
  max: number
  windowSeconds: number
  /** What is being limited: an IP address, a user ID, ... */
  who: (req: Request, res: Response) => string
}

/** Fixed window: one counter per caller per time slot. */
export function createRateLimiter(cache: Cache, logger: Logger) {
  return ({ name, max, windowSeconds, who }: Rule): RequestHandler =>
    async (req, res, next) => {
      const now = Math.floor(Date.now() / 1000)
      const slot = Math.floor(now / windowSeconds)
      // Hashed so that email addresses never appear in Redis keys.
      const caller = createHash('sha256').update(who(req, res)).digest('hex')
      let count = 0
      try {
        count = await cache.increment(`rl:${name}:${caller}:${slot}`, windowSeconds)
      } catch (error) {
        // Fails open: losing Redis must not lock everyone out.
        logger.warn({ err: error }, 'Rate limiter unavailable')
      }
      if (count > max) {
        const retryAfter = (slot + 1) * windowSeconds - now
        const minutes = Math.ceil(retryAfter / 60)
        res.set('Retry-After', String(retryAfter))
        throw new AppError(
          429,
          'RATE_LIMITED',
          `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
        )
      }
      next()
    }
}

export type RateLimiter = ReturnType<typeof createRateLimiter>
