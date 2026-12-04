import { Router } from 'express'

export interface HealthChecks {
  mongo: () => Promise<unknown>
  redis: () => Promise<unknown>
}

const TIMEOUT_MS = 2000

async function check(ping: () => Promise<unknown>) {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)
  })
  try {
    await Promise.race([ping(), timeout])
    return 'up'
  } catch {
    return 'down'
  } finally {
    clearTimeout(timer)
  }
}

export function healthRoutes(checks: HealthChecks) {
  const router = Router()

  router.get('/health', async (_req, res) => {
    const [mongo, redis] = await Promise.all([check(checks.mongo), check(checks.redis)])
    const healthy = mongo === 'up' && redis === 'up'
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', mongo, redis })
  })

  return router
}
