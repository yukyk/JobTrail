import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { AppError } from '../middleware/error.js'

const cursorSchema = z.object({ t: z.iso.datetime(), id: z.string().refine(isValidObjectId) })

/** A cursor is the sort position of the last item sent: (sort value, _id). */
export const encodeCursor = (sortValue: Date, id: string) =>
  Buffer.from(JSON.stringify({ t: sortValue.toISOString(), id })).toString('base64url')

export function decodeCursor(cursor: string) {
  try {
    const { t, id } = cursorSchema.parse(JSON.parse(Buffer.from(cursor, 'base64url').toString()))
    return { sortValue: new Date(t), id }
  } catch {
    throw new AppError(400, 'INVALID_CURSOR', 'That page link is not valid.')
  }
}
