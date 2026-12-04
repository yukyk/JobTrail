import nodemailer, { type Transporter } from 'nodemailer'
import type { Logger } from 'pino'
import type { Env } from './env.js'

export interface Mail {
  to: string
  subject: string
  text: string
}

export type SendMail = (mail: Mail) => Promise<void>

async function createTransport(env: Env): Promise<Transporter> {
  if (env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  }
  // Development only (env validation requires SMTP in production): a throwaway Ethereal
  // inbox that captures mail instead of delivering it.
  const account = await nodemailer.createTestAccount()
  return nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
  })
}

export function createMailer(env: Env, logger: Logger): SendMail {
  let transport: Promise<Transporter> | null = null

  return async (mail) => {
    transport ??= createTransport(env).catch((error) => {
      transport = null
      throw error
    })
    const info = await (await transport).sendMail({ from: env.MAIL_FROM, ...mail })
    const preview = nodemailer.getTestMessageUrl(info)
    if (preview) logger.info(`Email preview: ${preview}`)
  }
}
