import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'

export class AppError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Route not found.'))
}

function describe(error: unknown) {
  if (error instanceof AppError) {
    return { status: error.status, code: error.code, message: error.message }
  }
  if (error instanceof ZodError) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'One or more fields are invalid.',
      details: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    }
  }
  // Express's body parser reports bad input with a 4xx status on the error.
  const status = (error as { status?: number }).status
  if (status && status >= 400 && status < 500) {
    return { status, code: 'BAD_REQUEST', message: 'The request could not be read.' }
  }
  // Anything else is a bug: never leak its message to the client.
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong.' }
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const { status, ...body } = describe(error)
  if (status >= 500) req.log.error({ err: error }, 'Unhandled error')
  res.status(status).json({ error: { ...body, requestId: String(req.id) } })
}
