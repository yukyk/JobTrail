import type { RequestHandler } from 'express'
import type { ZodType } from 'zod'

/** Replaces the body with the parsed result; a ZodError becomes VALIDATION_ERROR. */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {})
    next()
  }
}
