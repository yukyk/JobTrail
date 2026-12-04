import bcrypt from 'bcryptjs'
import type { Logger } from 'pino'
import type { Mail, SendMail } from '../../config/mailer.js'
import { AppError } from '../../middleware/error.js'
import { hashToken, randomToken } from '../../utils/tokens.js'
import { User } from '../users/user.model.js'
import { passwordResetEmail } from './auth.emails.js'
import { revokeAllSessions } from './session.service.js'

const BCRYPT_COST = 12
const HOUR = 3_600_000
// Compared against when the email is unknown, so both cases take about as long.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST)

interface Dependencies {
  sendMail: SendMail
  clientOrigin: string
  logger: Logger
}

export function createAuthService({ sendMail, clientOrigin, logger }: Dependencies) {
  // Not awaited: a slow mail server must not slow the response or reveal that an
  // account exists. In the running app `sendMail` queues the email, with retries.
  const deliver = (mail: Mail) => {
    sendMail(mail).catch((error) => logger.error({ err: error }, 'Could not send email'))
  }

  const emailTaken = () => new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists.')
  const invalidToken = () => new AppError(400, 'INVALID_TOKEN', 'This link is invalid or expired.')

  return {
    async register(input: { name: string; email: string; password: string }) {
      if (await User.exists({ email: input.email })) throw emailTaken()
      const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST)
      try {
        const user = await User.create({ name: input.name, email: input.email, passwordHash })
        return String(user._id)
      } catch (error) {
        // The unique index is the real guarantee when two requests race.
        if ((error as { code?: number }).code === 11000) throw emailTaken()
        throw error
      }
    },

    async checkCredentials(email: string, password: string) {
      const user = await User.findOne({ email })
      const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)
      if (!user || !matches) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.')
      }
      return String(user._id)
    },

    async forgotPassword(email: string) {
      const token = randomToken()
      const user = await User.findOneAndUpdate(
        { email },
        { resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + HOUR) },
      )
      if (user) deliver(passwordResetEmail(email, clientOrigin, token))
    },

    async resetPassword(token: string, newPassword: string) {
      const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST)
      const user = await User.findOneAndUpdate(
        { resetTokenHash: hashToken(token), resetExpiresAt: { $gt: new Date() } },
        { passwordHash, $unset: { resetTokenHash: 1, resetExpiresAt: 1 } },
      )
      if (!user) throw invalidToken()
      await revokeAllSessions(String(user._id))
    },
  }
}
