import { createHash } from 'node:crypto'
import type { RequestHandler } from 'express'
import type { Logger } from 'pino'
import type { Cache } from '../config/cache.js'
import { AppError } from './error.js'

const PENDING_TTL = 60
const DONE_TTL = 24 * 60 * 60

interface Entry {
  hash: string
  status?: number
  body?: unknown
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/**
 * A repeated request with the same Idempotency-Key gets the first response again instead
 * of running twice. Must come after requireAuth and validateBody.
 */
export function idempotent(cache: Cache, logger: Logger): RequestHandler {
  const warn = (error: unknown) => logger.warn({ err: error }, 'Idempotency store unavailable')

  return async (req, res, next) => {
    const header = req.get('Idempotency-Key')
    if (!header) return next()

    const key = `idem:${res.locals.userId}:${sha256(header)}`
    const hash = sha256(JSON.stringify(req.body))
    let claimed: boolean
    let stored: string | null = null
    try {
      claimed = await cache.setIfAbsent(key, JSON.stringify({ hash }), PENDING_TTL)
      if (!claimed) stored = await cache.get(key)
    } catch (error) {
      warn(error)
      return next()
    }

    if (!claimed) {
      const entry = stored ? (JSON.parse(stored) as Entry) : null
      if (entry && entry.hash !== hash) {
        throw new AppError(422, 'IDEMPOTENCY_MISMATCH', 'This request key was already used.')
      }
      if (!entry?.status) {
        throw new AppError(409, 'IDEMPOTENCY_IN_PROGRESS', 'This request is still being handled.')
      }
      res.status(entry.status).json(entry.body)
      return
    }

    const send = res.json.bind(res)
    res.json = (body) => {
      // Only successes are remembered; after a failure the client may try again.
      const saved =
        res.statusCode < 400
          ? cache.set(key, JSON.stringify({ hash, status: res.statusCode, body }), DONE_TTL)
          : cache.delete(key)
      saved.catch(warn)
      return send(body)
    }
    next()
  }
}
