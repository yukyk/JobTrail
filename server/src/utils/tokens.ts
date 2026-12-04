import { createHash, randomBytes } from 'node:crypto'
import jwt, { type SignOptions } from 'jsonwebtoken'

export const randomToken = () => randomBytes(32).toString('hex')

/** A fast hash is enough here: the input is 256 random bits, so it cannot be guessed. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export function signAccessToken(userId: string, secret: string, ttl: string) {
  return jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: ttl as SignOptions['expiresIn'],
  })
}

/** Returns the user ID, or null if the token is forged, malformed or expired. */
export function verifyAccessToken(token: string, secret: string) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    return typeof payload === 'object' && payload.sub ? payload.sub : null
  } catch {
    return null
  }
}
