import { z } from 'zod'
import { APPLICATION_STATUSES } from '../lib/applicationStatus'

/**
 * The single source of truth for every auth request/response shape, mirroring
 * docs/spec.md §5 exactly. Both the MSW mock handlers (client/src/mocks/handlers.ts) and
 * the RTK Query endpoints (client/src/api/authApi.ts) import from here — never redeclare
 * a shape in either place — so swapping mocks for the real backend later is a config
 * change, not a rewrite.
 */

export const errorShapeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
    requestId: z.string(),
  }),
})
export type ErrorShape = z.infer<typeof errorShapeSchema>

export const registerRequestSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})
export type RegisterRequest = z.infer<typeof registerRequestSchema>

export const verifyEmailRequestSchema = z.object({
  token: z.string().min(1),
})
export type VerifyEmailRequest = z.infer<typeof verifyEmailRequestSchema>

export const resendVerificationRequestSchema = z.object({
  email: z.string().email('Enter a valid email'),
})
export type ResendVerificationRequest = z.infer<typeof resendVerificationRequestSchema>

export const loginRequestSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
export type LoginRequest = z.infer<typeof loginRequestSchema>

export const loginResponseSchema = z.object({
  accessToken: z.string(),
})
export type LoginResponse = z.infer<typeof loginResponseSchema>

export const refreshResponseSchema = z.object({
  accessToken: z.string(),
})
export type RefreshResponse = z.infer<typeof refreshResponseSchema>

export const forgotPasswordRequestSchema = z.object({
  email: z.string().email('Enter a valid email'),
})
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>

export const resetPasswordRequestSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
})
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>

export const meResponseSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  emailVerified: z.boolean(),
})
export type Me = z.infer<typeof meResponseSchema>

export function cursorPageSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({ data: z.array(item), nextCursor: z.string().nullable() })
}

export const jobSchema = z.object({
  id: z.string(),
  dedupeKey: z.string(),
  sources: z.array(z.object({ source: z.string(), externalId: z.string(), url: z.string() })),
  title: z.string(),
  company: z.string(),
  location: z.string(),
  remote: z.boolean(),
  description: z.string(),
  salaryMin: z.number().nullable(),
  salaryMax: z.number().nullable(),
  salaryCurrency: z.string().nullable(),
  tags: z.array(z.string()),
  postedAt: z.string(),
})
export type Job = z.infer<typeof jobSchema>

export const jobsSearchParamsSchema = z.object({
  q: z.string().optional(),
  location: z.string().optional(),
  remote: z.boolean().optional(),
  sources: z.array(z.string()).optional(),
  limit: z.number().optional(),
  cursor: z.string().nullable().optional(),
})
export type JobsSearchParams = z.infer<typeof jobsSearchParamsSchema>

export const savedSearchSchema = z.object({
  id: z.string(),
  name: z.string(),
  query: z.string(),
  location: z.string(),
  remoteOnly: z.boolean(),
  sources: z.array(z.string()),
  notifyEmail: z.boolean(),
  lastRunAt: z.string().nullable(),
})
export type SavedSearch = z.infer<typeof savedSearchSchema>

export const savedSearchInputSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  query: z.string().min(1, 'Search terms are required'),
  location: z.string().default(''),
  remoteOnly: z.boolean().default(false),
  sources: z.array(z.string()).default([]),
  notifyEmail: z.boolean().default(false),
})
export type SavedSearchInput = z.infer<typeof savedSearchInputSchema>

export const searchMatchSchema = z.object({
  id: z.string(),
  savedSearchId: z.string(),
  job: jobSchema,
  seen: z.boolean(),
  createdAt: z.string(),
})
export type SearchMatch = z.infer<typeof searchMatchSchema>

export const applicationStatusSchema = z.enum(APPLICATION_STATUSES)

export const applicationSchema = z.object({
  id: z.string(),
  jobId: z.string().nullable(),
  title: z.string(),
  company: z.string(),
  url: z.string().nullable(),
  location: z.string().nullable(),
  status: applicationStatusSchema,
  appliedAt: z.string().nullable(),
  followUpAt: z.string().nullable(),
  notes: z.array(z.object({ text: z.string(), at: z.string() })),
  statusHistory: z.array(
    z.object({
      from: applicationStatusSchema.nullable(),
      to: applicationStatusSchema,
      at: z.string(),
    }),
  ),
  updatedAt: z.string(),
})
export type Application = z.infer<typeof applicationSchema>

export const createApplicationRequestSchema = z.object({
  jobId: z.string().optional(),
  title: z.string().optional(),
  company: z.string().optional(),
  url: z.string().optional(),
  location: z.string().optional(),
})
export type CreateApplicationRequest = z.infer<typeof createApplicationRequestSchema>

export const updateApplicationRequestSchema = z.object({
  status: applicationStatusSchema.optional(),
  followUpAt: z.string().nullable().optional(),
})
export type UpdateApplicationRequest = z.infer<typeof updateApplicationRequestSchema>

export const addNoteRequestSchema = z.object({ text: z.string().min(1, 'Note cannot be empty') })
export type AddNoteRequest = z.infer<typeof addNoteRequestSchema>

export const applicationSummarySchema = z.record(applicationStatusSchema, z.number())
export type ApplicationSummary = z.infer<typeof applicationSummarySchema>
