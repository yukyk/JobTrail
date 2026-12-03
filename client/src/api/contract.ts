import { z } from 'zod'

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
