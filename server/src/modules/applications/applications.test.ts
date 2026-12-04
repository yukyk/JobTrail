import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createApp } from '../../app.js'
import { fakeReminders } from '../../testing/fakeQueues.js'
import { createLogger } from '../../config/logger.js'
import { memoryCache } from '../../testing/memoryCache.js'
import { signAccessToken } from '../../utils/tokens.js'
import { Job } from '../jobs/job.model.js'
import { Application } from './application.model.js'

try {
  process.loadEnvFile('.env')
} catch {
  // CI sets real environment variables instead of a file.
}

const secret = 'test-secret-test-secret-test-secret'
const app = createApp({
  logger: createLogger('silent'),
  allowedOrigins: ['http://localhost:5173'],
  checks: { mongo: async () => {}, redis: async () => {} },
  cache: memoryCache(),
  auth: {
    jwtSecret: secret,
    accessTtl: '15m',
    refreshTtlDays: 7,
    secureCookies: false,
    clientOrigin: 'http://localhost:5173',
    sendMail: async () => {},
  },
  reminders: fakeReminders(),
  jobs: { providers: [] },
})

function client(userId: string) {
  const auth = `Bearer ${signAccessToken(userId, secret, '15m')}`
  const url = (path: string) => `/api/v1/applications${path}`
  return {
    get: (path = '') => request(app).get(url(path)).set('Authorization', auth),
    post: (body: object, path = '') =>
      request(app).post(url(path)).set('Authorization', auth).send(body),
    patch: (path: string, body: object) =>
      request(app).patch(url(path)).set('Authorization', auth).send(body),
    delete: (path: string) => request(app).delete(url(path)).set('Authorization', auth),
  }
}

const alice = client('aaaaaaaaaaaaaaaaaaaaaaaa')
const bob = client('bbbbbbbbbbbbbbbbbbbbbbbb')
const manual = { title: 'Developer', company: 'Sample Co' }

const sampleJob = () =>
  Job.create({
    dedupeKey: 'sample',
    sources: [{ source: 'remotive', externalId: '1', url: 'https://example.com/1' }],
    title: 'Backend Engineer',
    company: 'Sample Co',
    location: 'Remote',
    postedAt: new Date(),
    fetchedAt: new Date(),
  })

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: 'jobtrail_apps_test',
    serverSelectionTimeoutMS: 10_000,
  })
})

beforeEach(async () => {
  const { name } = mongoose.connection
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database "${name}"`)
  await mongoose.connection.dropDatabase()
  await Promise.all([Application.syncIndexes(), Job.syncIndexes()])
})

afterAll(async () => {
  await mongoose.disconnect()
})

test('save a job, move it through the stages, add a note and summarize', async () => {
  const job = await sampleJob()
  const saved = await alice.post({ jobId: job.id }).expect(201)
  expect(saved.body).toMatchObject({
    title: 'Backend Engineer',
    url: 'https://example.com/1',
    status: 'saved',
    appliedAt: null,
  })
  const path = `/${saved.body.id}`

  const applied = await alice.patch(path, { status: 'applied' }).expect(200)
  expect(applied.body.appliedAt).not.toBeNull()
  await alice.patch(path, { status: 'interview', followUpAt: '2027-01-15' }).expect(200)
  const noted = await alice.post({ text: 'Sent portfolio' }, `${path}/notes`).expect(200)

  expect(noted.body.notes).toHaveLength(1)
  expect(noted.body.statusHistory.map((c: { to: string }) => c.to)).toEqual([
    'saved',
    'applied',
    'interview',
  ])
  const summary = await alice.get('/summary').expect(200)
  expect(summary.body).toMatchObject({ saved: 0, applied: 0, interview: 1, offer: 0 })
})

test('saving the same job again, even at the same moment, keeps one record', async () => {
  const job = await sampleJob()

  const both = await Promise.all([alice.post({ jobId: job.id }), alice.post({ jobId: job.id })])
  const again = await alice.post({ jobId: job.id }).expect(200)

  expect(both.map((r) => r.status).sort()).toEqual([200, 201])
  expect(new Set([...both, again].map((r) => r.body.id)).size).toBe(1)
  expect(await Application.countDocuments()).toBe(1)
})

test('an illegal status change is refused and changes nothing', async () => {
  const { body } = await alice.post(manual).expect(201)

  const refused = await alice.patch(`/${body.id}`, { status: 'offer' }).expect(400)
  expect(refused.body.error.code).toBe('INVALID_TRANSITION')

  await alice.patch(`/${body.id}`, { status: 'rejected' }).expect(200)
  await alice.patch(`/${body.id}`, { status: 'applied' }).expect(400)
  const after = await alice.get(`/${body.id}`).expect(200)
  expect(after.body.statusHistory).toHaveLength(2)
})

test('another user cannot see or change an application', async () => {
  const { body } = await alice.post(manual).expect(201)
  const path = `/${body.id}`

  await bob.get(path).expect(404)
  await bob.patch(path, { status: 'applied' }).expect(404)
  await bob.post({ text: 'hi' }, `${path}/notes`).expect(404)
  await bob.delete(path).expect(404)
  expect((await bob.get().expect(200)).body.data).toHaveLength(0)
  expect((await bob.get('/summary')).body.saved).toBe(0)

  await alice.delete(path).expect(200)
  await alice.get(path).expect(404)
})

test('cursor pages cover every application once', async () => {
  for (let n = 0; n < 5; n++) await alice.post({ ...manual, title: `Role ${n}` }).expect(201)
  const seen: string[] = []
  let cursor = ''

  do {
    const { body } = await alice.get(`?limit=2${cursor}`).expect(200)
    seen.push(...body.data.map((a: { id: string }) => a.id))
    cursor = body.nextCursor ? `&cursor=${body.nextCursor}` : ''
  } while (cursor)

  expect(seen).toHaveLength(5)
  expect(new Set(seen).size).toBe(5)
})

test('input is validated, including unsafe links', async () => {
  const unsafe = await alice.post({ ...manual, url: 'javascript:alert(1)' }).expect(400)
  expect(unsafe.body.error.details[0].field).toBe('url')
  await alice.post({ company: 'No title' }).expect(400)
  await alice.post({ jobId: 'cccccccccccccccccccccccc' }).expect(404)
  await request(app).get('/api/v1/applications').expect(401)
})

test('a repeated request with the same key creates one application', async () => {
  const send = (body: object) => alice.post(body).set('Idempotency-Key', 'key-1')

  const first = await send(manual).expect(201)
  const repeat = await send(manual).expect(201)
  const different = await send({ ...manual, title: 'Other' }).expect(422)

  expect(repeat.body).toEqual(first.body)
  expect(different.body.error.code).toBe('IDEMPOTENCY_MISMATCH')
  expect(await Application.countDocuments()).toBe(1)
})

test('a failed request does not use up its key', async () => {
  const body = { jobId: 'cccccccccccccccccccccccc' }
  await alice.post(body).set('Idempotency-Key', 'key-2').expect(404)
  await alice.post(body).set('Idempotency-Key', 'key-2').expect(404)
})
