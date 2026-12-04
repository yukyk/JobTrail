import type { Logger } from 'pino'
import type { Env } from '../config/env.js'
import type { SendMail } from '../config/mailer.js'
import { createQueueConnection } from '../config/queue.js'
import { createEmailQueue, queuedMailer } from './email.js'
import { createReminderQueue, createReminders } from './reminders.js'

/** What the API needs: it only adds jobs. The worker process runs them. */
export function createQueues(env: Env, sendDirectly: SendMail, logger: Logger) {
  const connection = createQueueConnection(env.REDIS_URL, 'api', logger)
  const emails = createEmailQueue(connection)
  const reminders = createReminderQueue(connection)
  for (const queue of [emails, reminders]) {
    queue.on('error', (error) => logger.warn({ err: error }, 'Queue error'))
  }

  return {
    sendMail: queuedMailer(emails, connection, sendDirectly, logger),
    reminders: createReminders(reminders, connection, logger),
    async close() {
      await Promise.allSettled([emails.close(), reminders.close()])
      connection.disconnect()
    },
  }
}
