import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createApp } from '../../app.js'
import { fakeReminders } from '../../testing/fakeQueues.js'
import { createLogger } from '../../config/logger.js'
import { memoryCache } from '../../testing/memoryCache.js'
import { signAccessToken } from '../../utils/tokens.js'
import { upsertJobs } from './ingest.js'
import { Job } from './job.model.js'
import { dedupeKey, toPlainText } from './normalize.js'
import { parseAdzuna } from './providers/adzuna.js'
import { parseArbeitnow } from './providers/arbeitnow.js'
import { parseRemotive } from './providers/remotive.js'
import type { JobProvider, ProviderJob, Source } from './providers/types.js'

try {
  process.loadEnvFile('.env')
} catch {
  // CI sets real environment variables instead of a file.
}

const listing = (n: number, overrides: Partial<ProviderJob> = {}): ProviderJob => ({
  source: 'remotive',
  externalId: String(n),
  url: `https://example.com/${n}`,
  title: `Engineer ${n}`,
  company: 'Sample Co',
  location: 'Remote',
  remote: true,
  descriptionHtml: '<p>Sample</p>',
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: null,
  tags: [],
  postedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
})

let calls = 0
const provider = (name: Source, result: () => ProviderJob[]): JobProvider => ({
  name,
  scope: () => name,
  fetch: async () => {
    calls += 1
    return result()
  },
})

const secret = 'test-secret-test-secret-test-secret'
const token = signAccessToken('0123456789abcdef01234567', secret, '15m')

const appWith = (...providers: JobProvider[]) =>
  createApp({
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
    jobs: { providers },
  })

const get = (app: ReturnType<typeof appWith>, path: string) =>
  request(app).get(`/api/v1${path}`).set('Authorization', `Bearer ${token}`)

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: 'jobtrail_jobs_test',
    serverSelectionTimeoutMS: 10_000,
  })
})

beforeEach(async () => {
  const { name } = mongoose.connection
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database "${name}"`)
  await mongoose.connection.dropDatabase()
  await Job.syncIndexes()
  calls = 0
})

afterAll(async () => {
  await mongoose.disconnect()
})

test('dedupe key ignores case, punctuation, accents and gender markers', () => {
  expect(dedupeKey('Backend Developer (m/w/d)', 'Müller GmbH', 'Berlin')).toBe(
    dedupeKey('backend  developer', 'Muller, GmbH.', 'BERLIN'),
  )
  expect(dedupeKey('C++ Developer', 'A', 'B')).not.toBe(dedupeKey('C Developer', 'A', 'B'))
})

test('descriptions are stored as plain text', () => {
  expect(toPlainText('<h2>Role</h2><p>Hi<script>alert(1)</script></p>')).not.toMatch(/<|alert/)
})

test('the same job from two boards becomes one job with two sources', async () => {
  const copy = listing(1, { source: 'arbeitnow', externalId: 'one', url: 'https://example.com/a' })

  await upsertJobs([listing(1), copy])
  await upsertJobs([listing(1), copy])

  const jobs = await Job.find()
  expect(jobs).toHaveLength(1)
  expect(jobs[0].sources.map((s) => s.source).sort()).toEqual(['arbeitnow', 'remotive'])
})

test('a repeated search is answered from the cache', async () => {
  const app = appWith(provider('remotive', () => [listing(1)]))

  const first = await get(app, '/jobs/search').expect(200)
  const second = await get(app, '/jobs/search').expect(200)

  expect(calls).toBe(1)
  expect(second.body.data).toEqual(first.body.data)
})

test('a failing source gives partial results, not an error', async () => {
  const broken = provider('arbeitnow', () => {
    throw new Error('down')
  })
  const app = appWith(provider('remotive', () => [listing(1)]), broken)

  const response = await get(app, '/jobs/search').expect(200)

  expect(response.body).toMatchObject({ partial: true, failedSources: ['arbeitnow'] })
  expect(response.body.data).toHaveLength(1)
})

test('cursor pages cover every job once, even with identical dates', async () => {
  const app = appWith(provider('remotive', () => [1, 2, 3, 4, 5].map((n) => listing(n))))
  const seen: string[] = []
  let cursor = ''

  do {
    const { body } = await get(app, `/jobs/search?limit=2${cursor}`).expect(200)
    seen.push(...body.data.map((job: { id: string }) => job.id))
    cursor = body.nextCursor ? `&cursor=${body.nextCursor}` : ''
  } while (cursor)

  expect(seen).toHaveLength(5)
  expect(new Set(seen).size).toBe(5)
})

test('keywords match titles and companies, not descriptions', async () => {
  const jobs = [
    listing(1, { title: 'Backend Developer' }),
    listing(2, { title: 'Growth Manager', descriptionHtml: '<p>Works with developers</p>' }),
    listing(3, { title: 'C++ Engineer', company: 'Developer Tools Ltd' }),
  ]
  const app = appWith(provider('remotive', () => jobs))
  const titles = async (q: string) => {
    const { body } = await get(app, `/jobs/search?q=${encodeURIComponent(q)}`).expect(200)
    return body.data.map((job: { title: string }) => job.title).sort()
  }

  expect(await titles('developer')).toEqual(['Backend Developer', 'C++ Engineer'])
  expect(await titles('backend DEVELOPER')).toEqual(['Backend Developer'])
  expect(await titles('c++')).toEqual(['C++ Engineer'])
  expect(await titles('end')).toEqual([])
})

test('search needs a login, and bad input is rejected', async () => {
  const app = appWith()

  await request(app).get('/api/v1/jobs/search').expect(401)
  await get(app, '/jobs/search?sources=linkedin').expect(400)
  await get(app, '/jobs/search?cursor=nonsense').expect(400)
  await get(app, '/jobs/not-an-id').expect(404)
})

test('each adapter maps a sample payload and skips broken items', () => {
  const [fromRemotive] = parseRemotive({
    jobs: [
      { id: 1, url: 'https://example.com/r', title: 'Dev', company_name: 'A ', publication_date: '2026-01-02T03:04:05' },
      { id: 'broken' },
    ],
  })
  const [fromArbeitnow] = parseArbeitnow({
    data: [{ slug: 's', url: 'https://example.com/a', title: 'Dev', company_name: 'B', created_at: 0 }],
  })
  const [fromAdzuna] = parseAdzuna({
    results: [
      {
        id: '9',
        redirect_url: 'https://example.com/z',
        title: 'Dev',
        company: { display_name: 'C' },
        location: { display_name: 'Pune' },
        salary_min: 500000,
        created: '2026-01-02T03:04:05Z',
      },
    ],
  })

  expect(fromRemotive).toMatchObject({ company: 'A', remote: true, location: 'Remote' })
  expect(fromRemotive.postedAt.toISOString()).toBe('2026-01-02T03:04:05.000Z')
  expect(fromArbeitnow).toMatchObject({ externalId: 's', location: 'Not listed' })
  expect(fromAdzuna).toMatchObject({ salaryCurrency: 'INR', location: 'Pune' })
})
