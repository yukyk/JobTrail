import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { APPLICATION_STATUSES } from './status.js'

const status = z.enum(APPLICATION_STATUSES)
const shortText = z.string().trim().max(200)

export const createSchema = z
  .object({
    jobId: z.string().refine(isValidObjectId, 'Unknown job').optional(),
    title: shortText.optional(),
    company: shortText.optional(),
    location: shortText.optional(),
    // The app renders this as a link, so schemes such as javascript: are refused.
    url: z
      .url({ protocol: /^https?$/, error: 'Enter a link starting with http or https' })
      .max(2000)
      .optional(),
  })
  .superRefine((input, ctx) => {
    if (input.jobId) return
    for (const field of ['title', 'company'] as const) {
      if (!input[field]) ctx.addIssue({ code: 'custom', path: [field], message: 'Required' })
    }
  })
export type CreateInput = z.infer<typeof createSchema>

export const updateSchema = z.object({
  status: status.optional(),
  followUpAt: z.iso
    .datetime({ offset: true })
    .or(z.iso.date())
    .nullable()
    .optional(),
  resumeVersion: shortText.nullable().optional(),
  contact: shortText.nullable().optional(),
})
export type UpdateInput = z.infer<typeof updateSchema>

export const noteSchema = z.object({
  text: z.string().trim().min(1, 'Note cannot be empty').max(2000),
})

export const listSchema = z.object({
  status: status.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().max(300).optional(),
})
export type ListInput = z.infer<typeof listSchema>
