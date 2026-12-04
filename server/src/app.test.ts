import request from 'supertest'
import { expect, test } from 'vitest'
import { createApp } from './app.js'
import { fakeReminders } from './testing/fakeQueues.js'
import { createLogger } from './config/logger.js'
import { memoryCache } from './testing/memoryCache.js'

const up = async () => 'PONG'
const down = async () => {
  throw new Error('unreachable')
}

const appWith = (redis: () => Promise<unknown>) =>
  createApp({
    logger: createLogger('silent'),
    allowedOrigins: ['http://localhost:5173'],
    checks: { mongo: up, redis },
    cache: memoryCache(),
    auth: {
      jwtSecret: 'unused-in-these-tests',
      accessTtl: '15m',
      refreshTtlDays: 7,
      secureCookies: false,
      clientOrigin: 'http://localhost:5173',
      sendMail: async () => {},
    },
    reminders: fakeReminders(),
    jobs: { providers: [] },
  })

test('health is 200 when Mongo and Redis respond', async () => {
  const response = await request(appWith(up)).get('/api/v1/health')

  expect(response.status).toBe(200)
  expect(response.body).toEqual({ status: 'ok', mongo: 'up', redis: 'up' })
})

test('health is 503 when a dependency is down', async () => {
  const response = await request(appWith(down)).get('/api/v1/health')

  expect(response.status).toBe(503)
  expect(response.body).toEqual({ status: 'degraded', mongo: 'up', redis: 'down' })
})

test('unknown routes use the standard error shape', async () => {
  const response = await request(appWith(up)).get('/api/v1/nope')

  expect(response.status).toBe(404)
  expect(response.body.error.code).toBe('NOT_FOUND')
  expect(response.body.error.requestId).toBe(response.headers['x-request-id'])
})
