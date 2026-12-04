import { model, Schema } from 'mongoose'

const refreshTokenSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true, unique: true },
  /** All tokens descended from one login share a family. */
  familyId: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  replacedByHash: String,
  userAgent: String,
  ip: String,
})

// MongoDB deletes each document once its expiresAt has passed.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
refreshTokenSchema.index({ userId: 1, familyId: 1 })

export const RefreshToken = model('RefreshToken', refreshTokenSchema)
