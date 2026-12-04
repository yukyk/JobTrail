import { z } from 'zod'
import { SOURCES } from './providers/types.js'

const text = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value || undefined)
  .optional()

export const searchQuerySchema = z.object({
  q: text,
  location: text,
  remote: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sources: z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.enum(SOURCES)))
    .optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  cursor: z.string().max(300).optional(),
})
