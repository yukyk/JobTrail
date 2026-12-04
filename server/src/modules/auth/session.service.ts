import { randomUUID } from 'node:crypto'
import { hashToken, randomToken } from '../../utils/tokens.js'
import { RefreshToken } from './refreshToken.model.js'

export interface ClientInfo {
  userAgent?: string
  ip?: string
}

export async function issueRefreshToken(
  userId: string,
  client: ClientInfo,
  ttlDays: number,
  familyId: string = randomUUID(),
) {
  const token = randomToken()
  await RefreshToken.create({
    userId,
    familyId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ttlDays * 86_400_000),
    ...client,
  })
  return token
}

const revoke = (filter: { familyId: string } | { userId: string }) =>
  RefreshToken.updateMany({ ...filter, revokedAt: null }, { revokedAt: new Date() })

export const revokeAllSessions = (userId: string) => revoke({ userId })

export async function revokeSession(token: string) {
  const record = await RefreshToken.findOne({ tokenHash: hashToken(token) })
  if (record) await revoke({ familyId: record.familyId })
}

/**
 * Swaps a refresh token for a new one in the same family. Presenting a token that was
 * already spent means two parties hold it, so the whole family is revoked.
 */
export async function rotateRefreshToken(token: string, client: ClientInfo, ttlDays: number) {
  const tokenHash = hashToken(token)
  const record = await RefreshToken.findOne({ tokenHash })
  if (!record || record.expiresAt <= new Date()) return null
  if (record.revokedAt) {
    await revoke({ familyId: record.familyId })
    return null
  }

  const userId = String(record.userId)
  // Create the replacement first: if another request spends the old token in between,
  // revoking the family below also covers this new one.
  const next = await issueRefreshToken(userId, client, ttlDays, record.familyId)
  const claimed = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null },
    { revokedAt: new Date(), replacedByHash: hashToken(next) },
  )
  if (!claimed) {
    await revoke({ familyId: record.familyId })
    return null
  }
  return { userId, token: next }
}
