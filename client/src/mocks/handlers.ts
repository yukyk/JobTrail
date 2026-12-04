import { http, HttpResponse, type HttpHandler } from 'msw'
import type { ZodError } from 'zod'
import {
  addNoteRequestSchema,
  createApplicationRequestSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
  resendVerificationRequestSchema,
  resetPasswordRequestSchema,
  savedSearchInputSchema,
  updateApplicationRequestSchema,
  verifyEmailRequestSchema,
} from '../api/contract'
import type { ApplicationStatus } from '../lib/applicationStatus'
import * as db from './db'

const API_URL = import.meta.env.VITE_API_URL

function paginate<T extends { id: string }>(items: T[], cursor: string | null, limit: number) {
  let startIndex = 0
  if (cursor) {
    try {
      const { id } = JSON.parse(atob(cursor)) as { id: string }
      const idx = items.findIndex((item) => item.id === id)
      if (idx !== -1) startIndex = idx + 1
    } catch {
      // bad cursor — start from the beginning
    }
  }
  const data = items.slice(startIndex, startIndex + limit)
  const nextCursor =
    startIndex + limit < items.length
      ? btoa(JSON.stringify({ id: data[data.length - 1].id }))
      : null
  return { data, nextCursor }
}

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

function authenticate(request: Request) {
  const token = bearerToken(request)
  if (!token || !db.isAccessTokenCurrent(token)) return null
  return db.getSessionUser()
}

const unauthorized = () => errorResponse(401, 'UNAUTHORIZED', 'Not authenticated.')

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
    const user = authenticate(request)
    if (!user) return unauthorized()
    return HttpResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
    })
  }),

  http.get(`${API_URL}/jobs/search`, ({ request }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()

    const url = new URL(request.url)
    const remoteParam = url.searchParams.get('remote')
    const sourcesParam = url.searchParams.get('sources')
    const jobs = db.searchJobs({
      q: url.searchParams.get('q') ?? undefined,
      location: url.searchParams.get('location') ?? undefined,
      remote: remoteParam === null ? undefined : remoteParam === 'true',
      sources: sourcesParam ? sourcesParam.split(',') : undefined,
    })
    const limit = Number(url.searchParams.get('limit') ?? 10)
    return HttpResponse.json(paginate(jobs, url.searchParams.get('cursor'), limit))
  }),

  http.get(`${API_URL}/jobs/:id`, ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const job = db.findJobById(params.id as string)
    if (!job) return errorResponse(404, 'NOT_FOUND', 'Job not found.')
    return HttpResponse.json(job)
  }),

  http.get(`${API_URL}/saved-searches`, ({ request }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    return HttpResponse.json(db.listSavedSearches(user.id))
  }),

  http.post(`${API_URL}/saved-searches`, async ({ request }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const parsed = savedSearchInputSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)
    return HttpResponse.json(db.createSavedSearch(user.id, parsed.data), { status: 201 })
  }),

  http.patch(`${API_URL}/saved-searches/:id`, async ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const parsed = savedSearchInputSchema.partial().safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)
    const updated = db.updateSavedSearch(params.id as string, user.id, parsed.data)
    if (!updated) return errorResponse(404, 'NOT_FOUND', 'Saved search not found.')
    return HttpResponse.json(updated)
  }),

  http.delete(`${API_URL}/saved-searches/:id`, ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    if (!db.deleteSavedSearch(params.id as string, user.id)) {
      return errorResponse(404, 'NOT_FOUND', 'Saved search not found.')
    }
    return HttpResponse.json({})
  }),

  http.get(`${API_URL}/saved-searches/:id/matches`, ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    return HttpResponse.json({
      data: db.listMatches(params.id as string, user.id),
      nextCursor: null,
    })
  }),

  http.post(`${API_URL}/saved-searches/:id/matches/seen`, ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    db.markMatchesSeen(params.id as string, user.id)
    return HttpResponse.json({})
  }),

  http.get(`${API_URL}/applications/summary`, ({ request }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    return HttpResponse.json(db.applicationSummary(user.id))
  }),

  http.get(`${API_URL}/applications`, ({ request }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const url = new URL(request.url)
    const status = (url.searchParams.get('status') as ApplicationStatus | null) ?? undefined
    const limit = Number(url.searchParams.get('limit') ?? 20)
    const apps = db.listApplications(user.id, status)
    return HttpResponse.json(paginate(apps, url.searchParams.get('cursor'), limit))
  }),

  http.post(`${API_URL}/applications`, async ({ request }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const parsed = createApplicationRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)
    const idempotencyKey = request.headers.get('Idempotency-Key') ?? undefined
    const application = db.createApplication(user.id, parsed.data, idempotencyKey)
    return HttpResponse.json(application, { status: 201 })
  }),

  http.get(`${API_URL}/applications/:id`, ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const application = db.findApplicationById(params.id as string, user.id)
    if (!application) return errorResponse(404, 'NOT_FOUND', 'Application not found.')
    return HttpResponse.json(application)
  }),

  http.patch(`${API_URL}/applications/:id`, async ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const parsed = updateApplicationRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)
    const result = db.updateApplication(params.id as string, user.id, parsed.data)
    if (result === 'NOT_FOUND') return errorResponse(404, 'NOT_FOUND', 'Application not found.')
    if (result === 'INVALID_TRANSITION') {
      return errorResponse(400, 'INVALID_TRANSITION', 'That status change is not allowed.')
    }
    return HttpResponse.json(result)
  }),

  http.delete(`${API_URL}/applications/:id`, ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    if (!db.deleteApplication(params.id as string, user.id)) {
      return errorResponse(404, 'NOT_FOUND', 'Application not found.')
    }
    return HttpResponse.json({})
  }),

  http.post(`${API_URL}/applications/:id/notes`, async ({ request, params }) => {
    const user = authenticate(request)
    if (!user) return unauthorized()
    const parsed = addNoteRequestSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error)
    const application = db.addApplicationNote(params.id as string, user.id, parsed.data.text)
    if (!application) return errorResponse(404, 'NOT_FOUND', 'Application not found.')
    return HttpResponse.json(application)
  }),
]
