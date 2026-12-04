import { pino } from 'pino'

export function createLogger(level: string) {
  return pino({
    level,
    // Tokens and cookies must never reach the logs.
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  })
}
