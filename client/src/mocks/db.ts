/**
 * The mock "backend" state: users plus one current session, persisted to sessionStorage
 * under this one key so reloading the tab doesn't wipe test data and silent refresh is
 * actually demonstrable. This is the "flag inside the mock layer" CLAUDE.md describes —
 * app code (authSlice, RTK Query) never reads this key directly; it only ever calls the
 * HTTP endpoints below and reacts to the response.
 */

import {
  ALLOWED_TRANSITIONS,
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../lib/applicationStatus'
import {
  DEMO_USER_ID,
  seedDemoApplications,
  seedDemoMatches,
  seedDemoSavedSearches,
} from './demoSeed'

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

interface MockJob {
  id: string
  dedupeKey: string
  sources: { source: string; externalId: string; url: string }[]
  title: string
  company: string
  location: string
  remote: boolean
  description: string
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string | null
  tags: string[]
  postedAt: string
}

interface MockSavedSearch {
  id: string
  userId: string
  name: string
  query: string
  location: string
  remoteOnly: boolean
  sources: string[]
  notifyEmail: boolean
  lastRunAt: string | null
}

interface MockMatch {
  id: string
  savedSearchId: string
  userId: string
  jobId: string
  seen: boolean
  createdAt: string
}

interface MockApplication {
  id: string
  userId: string
  jobId: string | null
  title: string
  company: string
  url: string | null
  location: string | null
  status: ApplicationStatus
  appliedAt: string | null
  followUpAt: string | null
  notes: { text: string; at: string }[]
  statusHistory: { from: ApplicationStatus | null; to: ApplicationStatus; at: string }[]
  updatedAt: string
}

interface MockDb {
  users: MockUser[]
  session: MockSession | null
  jobs: MockJob[]
  savedSearches: MockSavedSearch[]
  matches: MockMatch[]
  applications: MockApplication[]
  idempotencyKeys: Record<string, string>
}

// Bump the suffix when the seed changes, so an already-open tab picks up the new data.
const STORAGE_KEY = '__jobtrail_mock_backend__v3'

const SEED_JOBS: [string, string, string, boolean, string][] = [
  ['Frontend Engineer', 'Nimbus Labs', 'Bengaluru, India', false, 'adzuna'],
  ['Backend Engineer', 'Riverline', 'Remote', true, 'remotive'],
  ['Full Stack Developer', 'Arbeiten GmbH', 'Berlin, Germany', false, 'arbeitnow'],
  ['React Developer', 'PixelForge', 'Remote', true, 'remotive'],
  ['Node.js Engineer', 'DataWeave', 'Mumbai, India', false, 'adzuna'],
  ['DevOps Engineer', 'CloudNine', 'Remote', true, 'remotive'],
  ['Software Engineer', 'Kettle & Co', 'Amsterdam, Netherlands', false, 'arbeitnow'],
  ['Frontend Developer', 'Lighthouse Apps', 'Pune, India', false, 'adzuna'],
  ['Platform Engineer', 'Vectorial', 'Remote', true, 'remotive'],
  ['Junior Developer', 'StartUp Studio', 'Hamburg, Germany', false, 'arbeitnow'],
  ['Senior React Engineer', 'Quartz Labs', 'Delhi, India', false, 'adzuna'],
  ['Backend Developer', 'Northwind', 'Remote', true, 'remotive'],
]

function seedJobs(): MockJob[] {
  return SEED_JOBS.map(([title, company, location, remote, source], i) => ({
    id: crypto.randomUUID(),
    dedupeKey: `${title}-${company}-${location}`.toLowerCase(),
    sources: [{ source, externalId: `seed-${i}`, url: `https://example.com/jobs/${i}` }],
    title,
    company,
    location,
    remote,
    description: `${title} role at ${company}. Sample listing for local development.`,
    salaryMin: 40000 + i * 5000,
    salaryMax: 70000 + i * 6000,
    salaryCurrency: 'USD',
    tags: remote ? ['remote'] : ['onsite'],
    postedAt: new Date(Date.now() - i * 86400000).toISOString(),
  }))
}

function seedUsers(): MockUser[] {
  return [
    {
      id: DEMO_USER_ID,
      name: 'Demo User',
      email: 'demo@jobtrail.dev',
      password: 'Demo1234',
      emailVerified: true,
      verifyToken: null,
      resetToken: null,
    },
  ]
}

function load(): MockDb {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as MockDb
  } catch {
    // Corrupt or missing storage — fall through to a fresh mock db.
  }
  const jobs = seedJobs()
  return {
    users: seedUsers(),
    session: null,
    jobs,
    savedSearches: seedDemoSavedSearches(),
    matches: seedDemoMatches(jobs),
    applications: seedDemoApplications(),
    idempotencyKeys: {},
  }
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

export function searchJobs(params: {
  q?: string
  location?: string
  remote?: boolean
  sources?: string[]
}): MockJob[] {
  return db.jobs
    .filter((job) => {
      if (params.q && !`${job.title} ${job.company}`.toLowerCase().includes(params.q.toLowerCase()))
        return false
      if (params.location && !job.location.toLowerCase().includes(params.location.toLowerCase()))
        return false
      if (params.remote !== undefined && job.remote !== params.remote) return false
      if (params.sources?.length && !job.sources.some((s) => params.sources!.includes(s.source)))
        return false
      return true
    })
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt))
}

export function findJobById(id: string): MockJob | null {
  return db.jobs.find((j) => j.id === id) ?? null
}

export function listSavedSearches(userId: string): MockSavedSearch[] {
  return db.savedSearches.filter((s) => s.userId === userId)
}

export function createSavedSearch(
  userId: string,
  input: Omit<MockSavedSearch, 'id' | 'userId' | 'lastRunAt'>,
): MockSavedSearch {
  const savedSearch: MockSavedSearch = {
    id: crypto.randomUUID(),
    userId,
    lastRunAt: new Date().toISOString(),
    ...input,
  }
  db.savedSearches.push(savedSearch)
  // Seed a few matches now, simulating a daily run that already happened once
  // (the real cron is BullMQ, Phase B1/M5 — can't run in a browser).
  const candidates = searchJobs({ q: input.query, remote: input.remoteOnly || undefined }).slice(
    0,
    3,
  )
  for (const job of candidates) {
    db.matches.push({
      id: crypto.randomUUID(),
      savedSearchId: savedSearch.id,
      userId,
      jobId: job.id,
      seen: false,
      createdAt: new Date().toISOString(),
    })
  }
  persist()
  return savedSearch
}

export function updateSavedSearch(
  id: string,
  userId: string,
  patch: Partial<Omit<MockSavedSearch, 'id' | 'userId' | 'lastRunAt'>>,
): MockSavedSearch | null {
  const savedSearch = db.savedSearches.find((s) => s.id === id && s.userId === userId)
  if (!savedSearch) return null
  Object.assign(savedSearch, patch)
  persist()
  return savedSearch
}

export function deleteSavedSearch(id: string, userId: string): boolean {
  const index = db.savedSearches.findIndex((s) => s.id === id && s.userId === userId)
  if (index === -1) return false
  db.savedSearches.splice(index, 1)
  db.matches = db.matches.filter((m) => m.savedSearchId !== id)
  persist()
  return true
}

export function listMatches(
  savedSearchId: string,
  userId: string,
): (MockMatch & { job: MockJob })[] {
  return db.matches
    .filter((m) => m.savedSearchId === savedSearchId && m.userId === userId)
    .map((m) => ({ ...m, job: findJobById(m.jobId)! }))
    .filter((m) => m.job)
    .sort((a, b) => (a.seen === b.seen ? 0 : a.seen ? 1 : -1))
}

export function markMatchesSeen(savedSearchId: string, userId: string): void {
  db.matches.forEach((m) => {
    if (m.savedSearchId === savedSearchId && m.userId === userId) m.seen = true
  })
  persist()
}

export function listApplications(userId: string, status?: ApplicationStatus): MockApplication[] {
  return db.applications
    .filter((a) => a.userId === userId && (!status || a.status === status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function findApplicationById(id: string, userId: string): MockApplication | null {
  return db.applications.find((a) => a.id === id && a.userId === userId) ?? null
}

export function createApplication(
  userId: string,
  input: { jobId?: string; title?: string; company?: string; url?: string; location?: string },
  idempotencyKey?: string,
): MockApplication {
  if (idempotencyKey && db.idempotencyKeys[idempotencyKey]) {
    const existing = db.applications.find((a) => a.id === db.idempotencyKeys[idempotencyKey])
    if (existing) return existing
  }
  if (input.jobId) {
    const existing = db.applications.find((a) => a.userId === userId && a.jobId === input.jobId)
    if (existing) return existing
  }

  const job = input.jobId ? findJobById(input.jobId) : null
  const now = new Date().toISOString()
  const application: MockApplication = {
    id: crypto.randomUUID(),
    userId,
    jobId: input.jobId ?? null,
    title: job?.title ?? input.title ?? 'Untitled',
    company: job?.company ?? input.company ?? '',
    url: job?.sources[0]?.url ?? input.url ?? null,
    location: job?.location ?? input.location ?? null,
    status: 'saved',
    appliedAt: null,
    followUpAt: null,
    notes: [],
    statusHistory: [{ from: null, to: 'saved', at: now }],
    updatedAt: now,
  }
  db.applications.push(application)
  if (idempotencyKey) db.idempotencyKeys[idempotencyKey] = application.id
  persist()
  return application
}

export function updateApplication(
  id: string,
  userId: string,
  patch: { status?: ApplicationStatus; followUpAt?: string | null },
): MockApplication | 'NOT_FOUND' | 'INVALID_TRANSITION' {
  const application = findApplicationById(id, userId)
  if (!application) return 'NOT_FOUND'

  if (patch.status && patch.status !== application.status) {
    if (!ALLOWED_TRANSITIONS[application.status].includes(patch.status)) return 'INVALID_TRANSITION'
    application.statusHistory.push({
      from: application.status,
      to: patch.status,
      at: new Date().toISOString(),
    })
    application.status = patch.status
    if (patch.status === 'applied' && !application.appliedAt) {
      application.appliedAt = new Date().toISOString()
    }
  }
  if (patch.followUpAt !== undefined) application.followUpAt = patch.followUpAt
  application.updatedAt = new Date().toISOString()
  persist()
  return application
}

export function deleteApplication(id: string, userId: string): boolean {
  const index = db.applications.findIndex((a) => a.id === id && a.userId === userId)
  if (index === -1) return false
  db.applications.splice(index, 1)
  persist()
  return true
}

export function addApplicationNote(
  id: string,
  userId: string,
  text: string,
): MockApplication | null {
  const application = findApplicationById(id, userId)
  if (!application) return null
  application.notes.push({ text, at: new Date().toISOString() })
  application.updatedAt = new Date().toISOString()
  persist()
  return application
}

export function applicationSummary(userId: string): Record<ApplicationStatus, number> {
  const summary = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<
    ApplicationStatus,
    number
  >
  db.applications.filter((a) => a.userId === userId).forEach((a) => (summary[a.status] += 1))
  return summary
}
