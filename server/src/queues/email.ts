import { Queue, type Job } from 'bullmq'
import type { Redis } from 'ioredis'
import type { Logger } from 'pino'
import { assertConnected } from '../config/queue.js'
import type { Mail, SendMail } from '../config/mailer.js'

export const EMAIL_QUEUE = 'email'

export const createEmailQueue = (connection: Redis) =>
  new Queue<Mail>(EMAIL_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 30_000 },
      // A reset email contains its token, so the job is not kept around: deleted once
      // sent, and a failed one only as long as the token is valid.
      removeOnComplete: true,
      removeOnFail: { age: 3600 },
    },
  })

/** A `SendMail` that queues. If the queue is unavailable the email is sent directly. */
export function queuedMailer(
  queue: Queue<Mail>,
  connection: Redis,
  sendDirectly: SendMail,
  logger: Logger,
): SendMail {
  return async (mail) => {
    try {
      assertConnected(connection)
      await queue.add('send', mail)
    } catch (error) {
      logger.warn({ err: error }, 'Email queue unavailable; sending directly')
      await sendDirectly(mail)
    }
  }
}

export const processEmail = (sendMail: SendMail) => (job: Job<Mail>) => sendMail(job.data)
