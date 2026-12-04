import { z } from 'zod'
import { SOURCES } from '../jobs/providers/types.js'

// Mirrors savedSearchInputSchema in client/src/api/contract.ts.
export const inputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  query: z.string().trim().min(1, 'Search terms are required').max(100),
  location: z.string().trim().max(100),
  remoteOnly: z.boolean(),
  sources: z.array(z.enum(SOURCES)).max(SOURCES.length),
  notifyEmail: z.boolean(),
})
export type SavedSearchInput = z.infer<typeof inputSchema>

export const patchSchema = inputSchema.partial()

export const matchesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(300).optional(),
})
