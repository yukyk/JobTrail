import { randomUUID } from 'node:crypto'
import { Queue, QueueEvents, Worker } from 'bullmq'
import { Redis } from 'ioredis'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createLogger } from '../config/logger.js'
import { createReminderQueue, createReminders, reminderId } from './reminders.js'

try {
  process.loadEnvFile('.env')
} catch {
  // CI sets real environment variables instead of a file.
}

const connection = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null,
})
const created: Queue[] = []

/** A throwaway queue name, so a worker running on this machine never takes test jobs. */
function testQueue() {
  const queue = new Queue(`test-${randomUUID()}`, { connection })
  created.push(queue)
  return queue
}

async function finished(queue: Queue, jobId: string) {
  const events = new QueueEvents(queue.name, { connection })
  await events.waitUntilReady()
  return {
    async wait() {
      const job = (await queue.getJob(jobId))!
      await job.waitUntilFinished(events, 10_000)
      await events.close()
      return (await queue.getJob(jobId))!
    },
  }
}

beforeAll(async () => {
  await connection.ping()
})

afterAll(async () => {
  for (const queue of created) {
    await queue.obliterate({ force: true })
    await queue.close()
  }
  connection.disconnect()
})

test('a failing job is retried with backoff until it succeeds', async () => {
  const queue = testQueue()
  const times: number[] = []
  const job = await queue.add('flaky', {}, { attempts: 3, backoff: { type: 'exponential', delay: 100 } })
  const done = await finished(queue, job.id!)
  const worker = new Worker(
    queue.name,
    async () => {
      times.push(Date.now())
      if (times.length < 3) throw new Error('temporary')
    },
    { connection },
  )

  const result = await done.wait()
  await worker.close()

  expect(result.attemptsMade).toBe(3)
  expect(await result.getState()).toBe('completed')
  // Timers can fire a few milliseconds early.
  expect(times[1] - times[0]).toBeGreaterThanOrEqual(80)
  expect(times[2] - times[1]).toBeGreaterThanOrEqual(180)
})

test('a job scheduled before the worker died is run by the next worker', async () => {
  const queue = testQueue()
  const ran: string[] = []
  const first = new Worker(queue.name, async () => void ran.push('first'), { connection })
  await first.waitUntilReady()
  const job = await queue.add('later', {}, { delay: 1000 })
  await first.close(true)

  const done = await finished(queue, job.id!)
  const second = new Worker(queue.name, async () => void ran.push('second'), { connection })
  await done.wait()
  await second.close()

  expect(ran).toEqual(['second'])
})

test('rescheduling a reminder replaces it, and cancelling removes it', async () => {
  const name = `test-${randomUUID()}`
  const queue = createReminderQueue(connection, name)
  created.push(queue)
  const reminders = createReminders(queue, connection, createLogger('silent'))
  const inDays = (n: number) => new Date(Date.now() + n * 86_400_000)
  const later = inDays(5)

  await reminders.schedule('app1', inDays(1))
  await reminders.schedule('app1', later)

  expect(await queue.getDelayedCount()).toBe(1)
  expect((await queue.getJob(reminderId('app1')))?.data.at).toBe(later.toISOString())

  await reminders.cancel('app1')
  expect(await queue.getDelayedCount()).toBe(0)

  await reminders.schedule('app2', inDays(-3))
  expect(await queue.getDelayedCount()).toBe(0)
})
