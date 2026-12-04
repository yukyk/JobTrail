import { model, Schema } from 'mongoose'

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true },
    emailVerified: { type: Boolean, default: false },
    verifyTokenHash: String,
    verifyExpiresAt: Date,
    resetTokenHash: String,
    resetExpiresAt: Date,
  },
  { timestamps: true },
)

export const User = model('User', userSchema)
