import { http, HttpResponse, type HttpHandler } from 'msw'
import type { ZodError } from 'zod'
import {
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
  resendVerificationRequestSchema,
  resetPasswordRequestSchema,
  verifyEmailRequestSchema,
} from '../api/contract'
import * as db from './db'

const API_URL = import.meta.env.VITE_API_URL

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: { field: string; message: string }[],
) {
  return HttpResponse.json(
    { error: { code, message, details, requestId: crypto.randomUUID() } },
    { status },
  )
}

function validationError(zodError: ZodError) {
  return errorResponse(
    400,
    'VALIDATION_ERROR',
    'One or more fields are invalid.',
    zodError.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
  )
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length)
}

export const handlers: HttpHandler[] = [
  http.post(`${API_URL}/auth/register`, async ({ request }) => {
    const parsed = registerRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)

    if (db.findUserByEmail(parsed.data.email)) {
      return errorResponse(409, 'EMAIL_IN_USE', 'An account with this email already exists.')
    }

    const user = db.createUser(parsed.data.name, parsed.data.email, parsed.data.password)
    return HttpResponse.json({ devVerifyToken: user.verifyToken }, { status: 201 })
  }),

  http.post(`${API_URL}/auth/verify-email`, async ({ request }) => {
    const parsed = verifyEmailRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)

    const user = db.verifyUserByToken(parsed.data.token)
    if (!user) {
      return errorResponse(400, 'INVALID_TOKEN', 'This verification link is invalid or expired.')
    }
    return HttpResponse.json({})
  }),

  http.post(`${API_URL}/auth/resend-verification`, async ({ request }) => {
    const parsed = resendVerificationRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)

    const user = db.findUserByEmail(parsed.data.email)
    if (!user || user.emailVerified) return HttpResponse.json({})

    const refreshed = db.regenerateVerifyToken(parsed.data.email)
    return HttpResponse.json({ devVerifyToken: refreshed?.verifyToken })
  }),

  http.post(`${API_URL}/auth/login`, async ({ request }) => {
    const parsed = loginRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)

    const user = db.findUserByEmail(parsed.data.email)
    if (!user || user.password !== parsed.data.password) {
      return errorResponse(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.')
    }
    if (!user.emailVerified) {
      return errorResponse(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before logging in.')
    }

    const accessToken = db.startSession(user.id)
    return HttpResponse.json({ accessToken })
  }),

  http.post(`${API_URL}/auth/refresh`, () => {
    const sessionUser = db.getSessionUser()
    if (!sessionUser) {
      return errorResponse(401, 'NO_SESSION', 'No active session.')
    }
    const accessToken = db.rotateSession()
    return HttpResponse.json({ accessToken })
  }),

  http.post(`${API_URL}/auth/logout`, () => {
    db.endSession()
    return HttpResponse.json({})
  }),

  http.post(`${API_URL}/auth/forgot-password`, async ({ request }) => {
    const parsed = forgotPasswordRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)

    const user = db.setResetToken(parsed.data.email)
    // Always 202, same shape either way — no account enumeration. devResetToken is only
    // present when the account exists, which is a dev-mode-only convenience leak that a
    // real backend (no such field at all) never has.
    return HttpResponse.json({ devResetToken: user?.resetToken }, { status: 202 })
  }),

  http.post(`${API_URL}/auth/reset-password`, async ({ request }) => {
    const parsed = resetPasswordRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)

    const user = db.resetPasswordByToken(parsed.data.token, parsed.data.newPassword)
    if (!user) {
      return errorResponse(400, 'INVALID_TOKEN', 'This reset link is invalid or expired.')
    }
    return HttpResponse.json({})
  }),

  http.get(`${API_URL}/me`, ({ request }) => {
    const token = bearerToken(request)
    if (!token || !db.isAccessTokenCurrent(token)) {
      return errorResponse(401, 'UNAUTHORIZED', 'Not authenticated.')
    }
    const user = db.getSessionUser()
    if (!user) return errorResponse(401, 'UNAUTHORIZED', 'Not authenticated.')

    return HttpResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
    })
  }),
]
