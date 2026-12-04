import express from 'express'
import request from 'supertest'
import { expect, test } from 'vitest'
import { createLogger } from '../config/logger.js'
import { memoryCache } from '../testing/memoryCache.js'
import { createRateLimiter } from './rateLimit.js'

test('requests go through when the limiter store is down', async () => {
  const cache = {
    ...memoryCache(),
    increment: async () => {
      throw new Error('Redis is down')
    },
  }
  const limit = createRateLimiter(cache, createLogger('silent'))
  const app = express()
  app.get('/', limit({ name: 't', max: 0, windowSeconds: 60, who: () => 'x' }), (_req, res) => {
    res.json({})
  })

  const response = await request(app).get('/')

  expect(response.status).toBe(200)
})
