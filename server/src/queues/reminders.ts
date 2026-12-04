import { Queue } from 'bullmq'
import type { Redis } from 'ioredis'
import type { Logger } from 'pino'
import type { SendMail } from '../config/mailer.js'
import { assertConnected } from '../config/queue.js'
import { Application } from '../modules/applications/application.model.js'
import { User } from '../modules/users/user.model.js'

export const REMINDER_QUEUE = 'reminders'
const DAY = 86_400_000

export interface ReminderJob {
  applicationId: string
  /** The follow-up time this job was scheduled for. */
  at: string
}

export interface Reminders {
  schedule(applicationId: string, at: Date | null): Promise<void>
  cancel(applicationId: string): Promise<void>
}

export const createReminderQueue = (connection: Redis, name = REMINDER_QUEUE) =>
  new Queue<ReminderJob>(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 60_000 },
      removeOnComplete: true,
      removeOnFail: { age: 7 * 86_400 },
    },
  })

// BullMQ reserves ":" in its Redis keys, hence the dash.
export const reminderId = (applicationId: string) => `reminder-${applicationId}`

export function createReminders(
  queue: Queue<ReminderJob>,
  connection: Redis,
  logger: Logger,
): Reminders {
  async function schedule(applicationId: string, at: Date | null) {
    const jobId = reminderId(applicationId)
    try {
      assertConnected(connection)
      // BullMQ ignores an add whose ID already exists, so the old job is removed first.
      await queue.remove(jobId)
      // A date without a time means midnight UTC, so "today" is already slightly past
      // and is sent at once. Anything older than a day gets no reminder.
      if (!at || at.getTime() <= Date.now() - DAY) return
      const delay = Math.max(0, at.getTime() - Date.now())
      await queue.add('remind', { applicationId, at: at.toISOString() }, { jobId, delay })
    } catch (error) {
      // The application is already saved; only its reminder is lost.
      logger.warn({ err: error, applicationId }, 'Could not schedule reminder')
    }
  }

  return { schedule, cancel: (applicationId) => schedule(applicationId, null) }
}

export function processReminder({ sendMail, clientOrigin }: { sendMail: SendMail; clientOrigin: string }) {
  return async ({ data }: { data: ReminderJob }) => {
    // Things may have changed since the job was scheduled, so everything is re-checked.
    const application = await Application.findById(data.applicationId)
    if (!application) return 'skipped: deleted'
    if (application.status === 'rejected' || application.status === 'withdrawn') {
      return 'skipped: closed'
    }
    if (application.followUpAt?.toISOString() !== data.at) return 'skipped: rescheduled'
    const user = await User.findById(application.userId)
    if (!user) return 'skipped: no user'
    await sendMail({
      to: user.email,
      subject: `Follow up with ${application.company}`,
      text: `Time to follow up with ${application.company} about "${application.title}":\n${clientOrigin}/app/applications/${application.id}`,
    })
    return 'sent'
  }
}
