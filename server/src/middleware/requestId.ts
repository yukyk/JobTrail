import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

/** Used by the HTTP logger, so the same ID is on every log line, header and error body. */
export function genRequestId(_req: IncomingMessage, res: ServerResponse) {
  const id = randomUUID()
  res.setHeader('X-Request-Id', id)
  return id
}
