import { Router, type CookieOptions, type Request, type Response } from 'express'
import type { Logger } from 'pino'
import type { SendMail } from '../../config/mailer.js'
import { requireAuth } from '../../middleware/auth.js'
import { AppError } from '../../middleware/error.js'
import type { RateLimiter } from '../../middleware/rateLimit.js'
import { validateBody } from '../../middleware/validate.js'
import { signAccessToken } from '../../utils/tokens.js'
import { User } from '../users/user.model.js'
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.schemas.js'
import { createAuthService } from './auth.service.js'
import { issueRefreshToken, revokeSession, rotateRefreshToken } from './session.service.js'

export interface AuthConfig {
  jwtSecret: string
  accessTtl: string
  refreshTtlDays: number
  cookieDomain?: string
  secureCookies: boolean
  clientOrigin: string
  sendMail: SendMail
}

const COOKIE = 'jt_refresh'

export function authRoutes(config: AuthConfig, limit: RateLimiter, logger: Logger) {
  const router = Router()
  const auth = createAuthService({ ...config, logger })

  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.secureCookies,
    domain: config.cookieDomain,
    path: '/api/v1/auth',
  }

  const perIp = (name: string) =>
    limit({ name, max: 5, windowSeconds: 3600, who: (req) => req.ip ?? '' })
  // Per IP and email, so one person's wrong password does not lock out a whole network.
  const loginLimit = limit({
    name: 'login',
    max: 10,
    windowSeconds: 900,
    who: (req) => `${req.ip} ${req.body.email}`,
  })

  const clientInfo = (req: Request) => ({ userAgent: req.get('user-agent'), ip: req.ip })

  const sendSession = (res: Response, userId: string, refreshToken: string) => {
    res.cookie(COOKIE, refreshToken, {
      ...cookieOptions,
      maxAge: config.refreshTtlDays * 86_400_000,
    })
    res.json({ accessToken: signAccessToken(userId, config.jwtSecret, config.accessTtl) })
  }

  router.post('/auth/register', validateBody(registerSchema), perIp('register'), async (req, res) => {
    await auth.register(req.body)
    res.status(201).json({})
  })

  router.post('/auth/verify-email', validateBody(verifyEmailSchema), async (req, res) => {
    await auth.verifyEmail(req.body.token)
    res.json({})
  })

  router.post('/auth/resend-verification', validateBody(emailSchema), perIp('resend'), async (req, res) => {
    await auth.resendVerification(req.body.email)
    res.json({})
  })

  router.post('/auth/login', validateBody(loginSchema), loginLimit, async (req, res) => {
    const userId = await auth.checkCredentials(req.body.email, req.body.password)
    const token = await issueRefreshToken(userId, clientInfo(req), config.refreshTtlDays)
    sendSession(res, userId, token)
  })

  router.post('/auth/refresh', async (req, res) => {
    const current: unknown = req.cookies?.[COOKIE]
    const session =
      typeof current === 'string'
        ? await rotateRefreshToken(current, clientInfo(req), config.refreshTtlDays)
        : null
    if (!session) {
      res.clearCookie(COOKIE, cookieOptions)
      throw new AppError(401, 'NO_SESSION', 'No active session.')
    }
    sendSession(res, session.userId, session.token)
  })

  router.post('/auth/logout', async (req, res) => {
    const current: unknown = req.cookies?.[COOKIE]
    if (typeof current === 'string') await revokeSession(current)
    res.clearCookie(COOKIE, cookieOptions)
    res.json({})
  })

  router.post('/auth/forgot-password', validateBody(emailSchema), perIp('forgot'), async (req, res) => {
    await auth.forgotPassword(req.body.email)
    res.status(202).json({})
  })

  router.post('/auth/reset-password', validateBody(resetPasswordSchema), async (req, res) => {
    await auth.resetPassword(req.body.token, req.body.newPassword)
    res.json({})
  })

  router.get('/me', requireAuth(config.jwtSecret), async (_req, res) => {
    const user = await User.findById(res.locals.userId)
    if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    const { id, email, name, emailVerified } = user
    res.json({ id, email, name, emailVerified })
  })

  return router
}
