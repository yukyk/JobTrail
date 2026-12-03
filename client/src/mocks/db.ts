/**
 * The mock "backend" state: users plus one current session, persisted to sessionStorage
 * under this one key so reloading the tab doesn't wipe test data and silent refresh is
 * actually demonstrable. This is the "flag inside the mock layer" CLAUDE.md describes —
 * app code (authSlice, RTK Query) never reads this key directly; it only ever calls the
 * HTTP endpoints below and reacts to the response.
 */

interface MockUser {
  id: string
  name: string
  email: string
  password: string
  emailVerified: boolean
  verifyToken: string | null
  resetToken: string | null
}

interface MockSession {
  userId: string
  tokenVersion: number
}

interface MockDb {
  users: MockUser[]
  session: MockSession | null
}

const STORAGE_KEY = '__jobtrail_mock_backend__'

function load(): MockDb {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as MockDb
  } catch {
    // Corrupt or missing storage — fall through to a fresh mock db.
  }
  return { users: [], session: null }
}

const db: MockDb = load()

function persist() {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

/** Opaque mock bearer string, not a real JWT — signing a real token is the backend's
 * job in B1, and the client never decodes tokens for security decisions either way. */
function accessTokenFor(session: MockSession) {
  return `mock:${session.userId}:${session.tokenVersion}`
}

export function findUserByEmail(email: string): MockUser | null {
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null
}

export function findUserById(id: string): MockUser | null {
  return db.users.find((u) => u.id === id) ?? null
}

export function createUser(name: string, email: string, password: string): MockUser {
  const user: MockUser = {
    id: crypto.randomUUID(),
    name,
    email,
    password,
    emailVerified: false,
    verifyToken: crypto.randomUUID(),
    resetToken: null,
  }
  db.users.push(user)
  persist()
  return user
}

export function verifyUserByToken(token: string): MockUser | null {
  const user = db.users.find((u) => u.verifyToken === token) ?? null
  if (!user) return null
  user.emailVerified = true
  user.verifyToken = null
  persist()
  return user
}

export function regenerateVerifyToken(email: string): MockUser | null {
  const user = findUserByEmail(email)
  if (!user) return null
  user.verifyToken = crypto.randomUUID()
  persist()
  return user
}

export function setResetToken(email: string): MockUser | null {
  const user = findUserByEmail(email)
  if (!user) return null
  user.resetToken = crypto.randomUUID()
  persist()
  return user
}

export function resetPasswordByToken(token: string, newPassword: string): MockUser | null {
  const user = db.users.find((u) => u.resetToken === token) ?? null
  if (!user) return null
  user.password = newPassword
  user.resetToken = null
  persist()
  if (db.session?.userId === user.id) endSession()
  return user
}

export function startSession(userId: string): string {
  db.session = { userId, tokenVersion: 1 }
  persist()
  return accessTokenFor(db.session)
}

export function rotateSession(): string | null {
  if (!db.session) return null
  db.session.tokenVersion += 1
  persist()
  return accessTokenFor(db.session)
}

export function endSession(): void {
  db.session = null
  persist()
}

export function getSessionUser(): MockUser | null {
  if (!db.session) return null
  return findUserById(db.session.userId)
}

/** True if `token` is the current session's access token (not a stale pre-rotation one). */
export function isAccessTokenCurrent(token: string): boolean {
  if (!db.session) return false
  return token === accessTokenFor(db.session)
}
