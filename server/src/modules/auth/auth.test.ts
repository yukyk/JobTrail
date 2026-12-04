import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { createApp } from '../../app.js'
import { fakeReminders } from '../../testing/fakeQueues.js'
import { createLogger } from '../../config/logger.js'
import type { Mail } from '../../config/mailer.js'
import { memoryCache } from '../../testing/memoryCache.js'
import { User } from '../users/user.model.js'
import { RefreshToken } from './refreshToken.model.js'

try {
  process.loadEnvFile('.env')
} catch {
  // CI sets real environment variables instead of a file.
}

const outbox: Mail[] = []
const app = createApp({
  logger: createLogger('silent'),
  allowedOrigins: ['http://localhost:5173'],
  checks: { mongo: async () => {}, redis: async () => {} },
  cache: memoryCache(),
  auth: {
    jwtSecret: 'test-secret-test-secret-test-secret',
    accessTtl: '15m',
    refreshTtlDays: 7,
    secureCookies: false,
    clientOrigin: 'http://localhost:5173',
    sendMail: async (mail) => {
      outbox.push(mail)
    },
  },
  reminders: fakeReminders(),
  jobs: { providers: [] },
})

const user = { name: 'Test User', email: 'test@example.com', password: 'Password123' }

const post = (path: string, body: object = {}, cookie = '') =>
  request(app).post(`/api/v1/auth/${path}`).set('Cookie', cookie).send(body)

const emailedToken = () => new URL(outbox.at(-1)!.text.match(/http\S+/)![0]).searchParams.get('token')!

const cookieFrom = (response: request.Response) =>
  String(response.headers['set-cookie']).split(';')[0]

const register = () => post('register', user).expect(201)

const login = () => post('login', { email: user.email, password: user.password })

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: 'jobtrail_test',
    serverSelectionTimeoutMS: 10_000,
  })
})

beforeEach(async () => {
  const { name } = mongoose.connection
  // This wipes data, so never let it run against a real database.
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database "${name}"`)
  await mongoose.connection.dropDatabase()
  await Promise.all([User.syncIndexes(), RefreshToken.syncIndexes()])
  outbox.length = 0
})

afterAll(async () => {
  await mongoose.disconnect()
})

test('registering logs in; then log in, read /me, refresh and log out', async () => {
  const registered = await register()
  expect(registered.body.accessToken).toEqual(expect.any(String))
  expect(String(registered.headers['set-cookie'])).toContain('HttpOnly')
  await post('refresh', {}, cookieFrom(registered)).expect(200)
  expect(outbox).toHaveLength(0)

  const session = await login().expect(200)
  expect(String(session.headers['set-cookie'])).toContain('HttpOnly')

  const me = await request(app)
    .get('/api/v1/me')
    .set('Authorization', `Bearer ${session.body.accessToken}`)
    .expect(200)
  expect(me.body).toMatchObject({ email: user.email, name: user.name })
  expect(me.body.passwordHash).toBeUndefined()

  const refreshed = await post('refresh', {}, cookieFrom(session)).expect(200)
  await post('logout', {}, cookieFrom(refreshed)).expect(200)
  await post('refresh', {}, cookieFrom(refreshed)).expect(401)
})

test('reusing a spent refresh token revokes the whole family', async () => {
  await register()
  const first = cookieFrom(await login())
  const second = cookieFrom(await post('refresh', {}, first).expect(200))

  await post('refresh', {}, first).expect(401)
  await post('refresh', {}, second).expect(401)
})

test('a password reset works once and ends all existing sessions', async () => {
  const first = cookieFrom(await register())
  const second = cookieFrom(await login())
  await post('forgot-password', { email: user.email }).expect(202)
  const token = emailedToken()

  await post('reset-password', { token, newPassword: 'NewPassword456' }).expect(200)

  await post('reset-password', { token, newPassword: 'Another789000' }).expect(400)
  await post('refresh', {}, first).expect(401)
  await post('refresh', {}, second).expect(401)
  await login().expect(401)
  await post('login', { email: user.email, password: 'NewPassword456' }).expect(200)
})

test('an expired reset token is rejected', async () => {
  await register()
  await post('forgot-password', { email: user.email }).expect(202)
  await User.updateOne({ email: user.email }, { resetExpiresAt: new Date(Date.now() - 1000) })

  const response = await post('reset-password', {
    token: emailedToken(),
    newPassword: 'NewPassword456',
  }).expect(400)

  expect(response.body.error.code).toBe('INVALID_TOKEN')
  await login().expect(200)
})

test('an account stored as unverified can log in', async () => {
  await User.collection.insertOne({
    name: user.name,
    email: user.email,
    passwordHash: await bcrypt.hash(user.password, 4),
    emailVerified: false,
  })

  await login().expect(200)
})

test('forgot password does not reveal whether an account exists', async () => {
  await register()

  const known = await post('forgot-password', { email: user.email }).expect(202)
  const unknown = await post('forgot-password', { email: 'nobody@example.com' }).expect(202)

  expect(unknown.body).toEqual(known.body)
})

test('the eleventh login attempt for one email is refused', async () => {
  // The clock is frozen so the attempts cannot straddle two windows.
  vi.useFakeTimers({ toFake: ['Date'] })
  const attempt = (email: string) => post('login', { email, password: 'wrong-password' })

  for (let n = 0; n < 10; n++) await attempt('target@example.com').expect(401)
  const blocked = await attempt('target@example.com').expect(429)
  await attempt('someone@example.com').expect(401)

  expect(blocked.body.error.code).toBe('RATE_LIMITED')
  expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
  vi.useRealTimers()
})

test('a query operator in place of a string is rejected', async () => {
  const response = await post('login', { email: { $ne: null }, password: 'x' }).expect(400)
  expect(response.body.error.code).toBe('VALIDATION_ERROR')
})
