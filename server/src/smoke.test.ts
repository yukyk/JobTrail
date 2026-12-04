import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createApp } from './app.js'
import { createLogger } from './config/logger.js'
import { Application } from './modules/applications/application.model.js'
import { Job } from './modules/jobs/job.model.js'
import type { JobProvider } from './modules/jobs/providers/types.js'
import { User } from './modules/users/user.model.js'
import { fakeReminders } from './testing/fakeQueues.js'
import { memoryCache } from './testing/memoryCache.js'

try {
  process.loadEnvFile('.env')
} catch {
  // CI sets real environment variables instead of a file.
}

// Providers are always faked in tests: real job APIs are never called.
const provider: JobProvider = {
  name: 'remotive',
  scope: () => 'remotive',
  fetch: async () => [
    {
      source: 'remotive',
      externalId: '1',
      url: 'https://example.com/1',
      title: 'Backend Developer',
      company: 'Sample Co',
      location: 'Remote',
      remote: true,
      descriptionHtml: '<p>Sample listing</p>',
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      tags: [],
      postedAt: new Date(),
    },
  ],
}

const app = createApp({
  logger: createLogger('silent'),
  allowedOrigins: ['http://localhost:5173'],
  checks: { mongo: async () => {}, redis: async () => {} },
  cache: memoryCache(),
  auth: {
    jwtSecret: 'test-secret-test-secret-test-secret',
    accessTtl: '15m',
    refreshTtlDays: 7,
    secureCookies: false,
    clientOrigin: 'http://localhost:5173',
    sendMail: async () => {},
  },
  jobs: { providers: [provider] },
  reminders: fakeReminders(),
})

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: 'jobtrail_smoke_test',
    serverSelectionTimeoutMS: 10_000,
  })
  const { name } = mongoose.connection
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database "${name}"`)
  await mongoose.connection.dropDatabase()
  await Promise.all([User.syncIndexes(), Job.syncIndexes(), Application.syncIndexes()])
})

afterAll(async () => {
  await mongoose.disconnect()
})

test('main flow: register, log in, search, save, move status, read the summary', async () => {
  const account = { name: 'Smoke', email: 'smoke@example.com', password: 'Password123' }
  await request(app).post('/api/v1/auth/register').send(account).expect(201)
  const session = await request(app).post('/api/v1/auth/login').send(account).expect(200)
  const auth = { Authorization: `Bearer ${session.body.accessToken}` }

  const found = await request(app).get('/api/v1/jobs/search?q=backend').set(auth).expect(200)
  expect(found.body.data).toHaveLength(1)

  const saved = await request(app)
    .post('/api/v1/applications')
    .set(auth)
    .send({ jobId: found.body.data[0].id })
    .expect(201)
  await request(app)
    .patch(`/api/v1/applications/${saved.body.id}`)
    .set(auth)
    .send({ status: 'applied' })
    .expect(200)

  const summary = await request(app).get('/api/v1/applications/summary').set(auth).expect(200)
  expect(summary.body).toMatchObject({ saved: 0, applied: 1 })
})
