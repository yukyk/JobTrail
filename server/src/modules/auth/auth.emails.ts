import type { Mail } from '../../config/mailer.js'

export function verificationEmail(to: string, clientOrigin: string, token: string): Mail {
  return {
    to,
    subject: 'Verify your email',
    text: `Confirm your email address (link valid for 24 hours):\n${clientOrigin}/verify-email?token=${token}`,
  }
}

export function passwordResetEmail(to: string, clientOrigin: string, token: string): Mail {
  return {
    to,
    subject: 'Reset your password',
    text: `Set a new password (link valid for 1 hour):\n${clientOrigin}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`,
  }
}
