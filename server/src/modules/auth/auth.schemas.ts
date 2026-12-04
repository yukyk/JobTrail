import { z } from 'zod'

// Mirrors client/src/api/contract.ts. Strict string types also block operator
// injection: an object such as {"$ne": null} never reaches a query.

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'))

const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  // bcrypt silently ignores everything after 72 bytes.
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long')

const token = z.string().min(1).max(200)

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email,
  password: newPassword,
})
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(200),
})
export const emailSchema = z.object({ email })
export const verifyEmailSchema = z.object({ token })
export const resetPasswordSchema = z.object({ token, newPassword })
