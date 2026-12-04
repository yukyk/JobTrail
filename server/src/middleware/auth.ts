import type { RequestHandler } from 'express'
import { verifyAccessToken } from '../utils/tokens.js'
import { AppError } from './error.js'

export function requireAuth(secret: string): RequestHandler {
  return (req, res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? []
    const userId = scheme === 'Bearer' && token ? verifyAccessToken(token, secret) : null
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    res.locals.userId = userId
    next()
  }
}
