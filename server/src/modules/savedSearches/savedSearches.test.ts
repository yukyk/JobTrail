import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createApp } from '../../app.js'
import { fakeReminders } from '../../testing/fakeQueues.js'
import { createLogger } from '../../config/logger.js'
import { memoryCache } from '../../testing/memoryCache.js'
import { signAccessToken } from '../../utils/tokens.js'
import { Job } from '../jobs/job.model.js'
import { SavedSearch, SearchMatch } from './savedSearch.model.js'
import { runMatching } from './savedSearches.service.js'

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
  const url = (path: string) => `/api/v1/saved-searches${path}`
  return {
    get: (path = '') => request(app).get(url(path)).set('Authorization', auth),
    post: (body: object = {}, path = '') =>
      request(app).post(url(path)).set('Authorization', auth).send(body),
    patch: (path: string, body: object) =>
      request(app).patch(url(path)).set('Authorization', auth).send(body),
    delete: (path: string) => request(app).delete(url(path)).set('Authorization', auth),
  }
}

const alice = client('aaaaaaaaaaaaaaaaaaaaaaaa')
const bob = client('bbbbbbbbbbbbbbbbbbbbbbbb')

const input = {
  name: 'Backend',
  query: 'backend',
  location: '',
  remoteOnly: false,
  sources: [],
  notifyEmail: false,
}

const addJob = (n: number, title: string) =>
  Job.create({
    dedupeKey: `job-${n}`,
    sources: [{ source: 'remotive', externalId: String(n), url: `https://example.com/${n}` }],
    title,
    company: 'Sample Co',
    location: 'Remote',
    remote: true,
    postedAt: new Date(2026, 0, n),
    fetchedAt: new Date(),
  })

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: 'jobtrail_m4_test',
    serverSelectionTimeoutMS: 10_000,
  })
})

beforeEach(async () => {
  const { name } = mongoose.connection
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database "${name}"`)
  await mongoose.connection.dropDatabase()
  await Promise.all([Job.syncIndexes(), SavedSearch.syncIndexes(), SearchMatch.syncIndexes()])
})

afterAll(async () => {
  await mongoose.disconnect()
})

test('a saved search matches stored jobs once, however often it runs', async () => {
  await addJob(1, 'Backend Developer')
  await addJob(2, 'Designer')

  const { body } = await alice.post(input).expect(201)
  expect(body.lastRunAt).not.toBeNull()
  await runMatching((await SavedSearch.findById(body.id))!)

  const matches = await alice.get(`/${body.id}/matches`).expect(200)
  expect(matches.body.data.map((m: { job: { title: string } }) => m.job.title)).toEqual([
    'Backend Developer',
  ])
})

test('matches list unseen first, across pages', async () => {
  for (const n of [1, 2, 3]) await addJob(n, `Backend ${n}`)
  const { body } = await alice.post(input).expect(201)
  const path = `/${body.id}/matches`

  await alice.post({}, `${path}/seen`).expect(200)
  await addJob(4, 'Backend 4')
  await runMatching((await SavedSearch.findById(body.id))!)

  const seen: [string, boolean][] = []
  let cursor = ''
  do {
    const page = await alice.get(`${path}?limit=1${cursor}`).expect(200)
    for (const m of page.body.data) seen.push([m.job.title, m.seen])
    cursor = page.body.nextCursor ? `&cursor=${page.body.nextCursor}` : ''
  } while (cursor)

  expect(seen).toEqual([
    ['Backend 4', false],
    ['Backend 3', true],
    ['Backend 2', true],
    ['Backend 1', true],
  ])
})

test('changing the keywords rebuilds the matches', async () => {
  await addJob(1, 'Backend Developer')
  await addJob(2, 'Designer')
  const { body } = await alice.post(input).expect(201)

  await alice.patch(`/${body.id}`, { query: 'designer' }).expect(200)

  const matches = await alice.get(`/${body.id}/matches`).expect(200)
  expect(matches.body.data).toHaveLength(1)
  expect(matches.body.data[0].job.title).toBe('Designer')
})

test('another user cannot see or change a saved search', async () => {
  const { body } = await alice.post(input).expect(201)
  const path = `/${body.id}`

  await bob.get(`${path}/matches`).expect(404)
  await bob.post({}, `${path}/matches/seen`).expect(404)
  await bob.patch(path, { name: 'Mine now' }).expect(404)
  await bob.delete(path).expect(404)
  expect((await bob.get().expect(200)).body).toEqual([])

  await alice.delete(path).expect(200)
  expect((await alice.get()).body).toEqual([])
})
