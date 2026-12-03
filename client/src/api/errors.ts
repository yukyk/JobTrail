import { errorShapeSchema, type ErrorShape } from './contract'

interface ApiErrorLike {
  status: number
  data: ErrorShape
}

/** True if a caught RTK Query error matches the standard `{ error: {...} }` shape. */
export function isApiError(err: unknown): err is ApiErrorLike {
  if (typeof err !== 'object' || err === null || !('data' in err)) return false
  return errorShapeSchema.safeParse((err as { data?: unknown }).data).success
}

export function getErrorMessage(err: unknown, fallback: string): string {
  return isApiError(err) ? err.data.error.message : fallback
}
