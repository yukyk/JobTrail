import mongoose from 'mongoose'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createLogger } from '../config/logger.js'
import type { Mail } from '../config/mailer.js'
import { Application } from '../modules/applications/application.model.js'
import { Job } from '../modules/jobs/job.model.js'
import type { JobProvider } from '../modules/jobs/providers/types.js'
import { createSearchService } from '../modules/jobs/search.service.js'
import { SavedSearch, SearchMatch } from '../modules/savedSearches/savedSearch.model.js'
import { User } from '../modules/users/user.model.js'
import { memoryCache } from '../testing/memoryCache.js'
import { processReminder } from './reminders.js'
import { runSavedSearch } from './savedSearchRun.js'

try {
  process.loadEnvFile('.env')
} catch {
  // CI sets real environment variables instead of a file.
}

const outbox: Mail[] = []
const mail = {
  sendMail: async (m: Mail) => {
    outbox.push(m)
  },
  clientOrigin: 'http://localhost:5173',
}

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
      descriptionHtml: '',
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      tags: [],
      postedAt: new Date(),
    },
  ],
}

const createUser = () => User.create({ name: 'T', email: 't@example.com', passwordHash: 'x' })

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: 'jobtrail_m5_test',
    serverSelectionTimeoutMS: 10_000,
  })
})

beforeEach(async () => {
  const { name } = mongoose.connection
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database "${name}"`)
  await mongoose.connection.dropDatabase()
  await Promise.all([Job.syncIndexes(), SavedSearch.syncIndexes(), SearchMatch.syncIndexes()])
  outbox.length = 0
})

afterAll(async () => {
  await mongoose.disconnect()
})

test('a reminder is sent only while it is still wanted', async () => {
  const user = await createUser()
  const at = new Date('2027-01-01T00:00:00.000Z')
  const application = await Application.create({
    userId: user._id,
    title: 'Backend Developer',
    company: 'Sample Co',
    followUpAt: at,
  })
  const run = () =>
    processReminder(mail)({ data: { applicationId: application.id, at: at.toISOString() } })

  expect(await run()).toBe('sent')
  expect(outbox[0].to).toBe(user.email)

  await application.updateOne({ followUpAt: new Date('2027-02-01') })
  expect(await run()).toBe('skipped: rescheduled')
  await application.updateOne({ followUpAt: at, status: 'rejected' })
  expect(await run()).toBe('skipped: closed')
  await application.deleteOne()
  expect(await run()).toBe('skipped: deleted')
  expect(outbox).toHaveLength(1)
})

test('a daily run emails once about new matches, and only if asked', async () => {
  const user = await createUser()
  const search = createSearchService(memoryCache(), [provider], createLogger('silent'))
  const save = (notifyEmail: boolean) =>
    SavedSearch.create({ userId: user._id, name: 'Backend', query: 'backend', notifyEmail })
  const loud = await save(true)
  const quiet = await save(false)
  const run = (id: string) => runSavedSearch(id, { ...mail, search })

  expect(await run(loud.id)).toBe(1)
  expect(await run(loud.id)).toBe(0)
  expect(await run(quiet.id)).toBe(1)

  expect(outbox).toHaveLength(1)
  expect(outbox[0].subject).toBe('1 new job for "Backend"')
})
