/* global console, process, fetch, AbortSignal */
// Starts a throwaway two-shard cluster on this machine, runs JobTrail against it and reports.
// Usage: npm run shard:lab   (needs mongod and mongos in ~/shardlab/bin, or MONGO_BIN)
// Nothing here reads server/.env, so the real database is never touched.
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, openSync, rmSync } from 'node:fs'
import net from 'node:net'
import { homedir } from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { upsertJobs } from '../src/modules/jobs/ingest.ts'

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LAB = path.join(homedir(), 'shardlab')
const BIN = process.env.MONGO_BIN ?? path.join(LAB, 'bin')
const RUN = path.join(LAB, 'run')
const DB = 'jobtrail_shard'
const PORTS = { cfg: 27019, s1: 27018, s2: 27028, mongos: 27030, api: 4556, noRedis: 6399 }
const URI = `mongodb://localhost:${PORTS.mongos}/${DB}`
const API = `http://localhost:${PORTS.api}/api/v1`
const { MongoClient, ObjectId } = mongoose.mongo

const children = []
const clients = []
let failures = 0

function check(label, ok, detail = '') {
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`)
}

const busy = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port })
    socket.on('connect', () => (socket.destroy(), resolve(true)))
    socket.on('error', () => resolve(false))
  })

async function until(test, ms = 60_000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await test().catch(() => false)) return true
    await sleep(500)
  }
  return false
}

function run(command, args, options = {}) {
  const child = spawn(command, args, { stdio: 'ignore', ...options })
  child.on('error', (error) => console.error(`${command}: ${error.message}`))
  children.push(child)
  return child
}

const kill = (child) => {
  if (child.exitCode !== null) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
  else child.kill('SIGKILL')
}

async function connect(port, direct = true) {
  const client = new MongoClient(`mongodb://localhost:${port}/?directConnection=${direct}`, {
    serverSelectionTimeoutMS: 3000,
  })
  await client.connect()
  clients.push(client)
  return client
}

const mongod = (name, role) => {
  const dbpath = path.join(RUN, name)
  mkdirSync(dbpath, { recursive: true })
  return run(path.join(BIN, 'mongod'), [
    role, '--replSet', name, '--port', String(PORTS[name]), '--dbpath', dbpath,
    '--bind_ip', 'localhost', '--wiredTigerCacheSizeGB', '0.5',
    '--logpath', path.join(RUN, `${name}.log`),
  ])
}

async function initReplicaSet(name) {
  let client
  await until(async () => Boolean((client = await connect(PORTS[name]))))
  await client.db('admin').command({
    replSetInitiate: {
      _id: name,
      ...(name === 'cfg' && { configsvr: true }),
      members: [{ _id: 0, host: `localhost:${PORTS[name]}` }],
    },
  })
  if (!(await until(async () => (await client.db('admin').command({ hello: 1 })).isWritablePrimary)))
    throw new Error(`${name} did not become primary`)
}

async function call(method, route, { body, token } = {}) {
  try {
    const res = await fetch(API + route, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    })
    return { status: res.status, data: await res.json().catch(() => null) }
  } catch (error) {
    return { status: 0, data: { error: { code: error.name } } }
  }
}

/** An ObjectId created `days` from now, to place seeded users either side of the real ones. */
const idAt = (days) =>
  new ObjectId(
    Math.floor(Date.now() / 1000 + days * 86_400).toString(16) + randomBytes(8).toString('hex'),
  )
const sha = (text) => createHash('sha256').update(text).digest('hex')

async function main() {
  for (const [name, port] of Object.entries(PORTS))
    if (await busy(port)) throw new Error(`Port ${port} (${name}) is already in use`)
  rmSync(RUN, { recursive: true, force: true })

  console.log('Starting config server, two shards and mongos ...')
  mongod('cfg', '--configsvr')
  mongod('s1', '--shardsvr')
  mongod('s2', '--shardsvr')
  for (const name of ['cfg', 's1', 's2']) await initReplicaSet(name)
  run(path.join(BIN, 'mongos'), [
    '--configdb', `cfg/localhost:${PORTS.cfg}`, '--port', String(PORTS.mongos),
    '--bind_ip', 'localhost', '--logpath', path.join(RUN, 'mongos.log'),
  ])
  let router
  if (!(await until(async () => Boolean((router = await connect(PORTS.mongos, false))))))
    throw new Error('mongos did not start')
  const admin = router.db('admin')
  for (const name of ['s1', 's2'])
    await admin.command({ addShard: `${name}/localhost:${PORTS[name]}` })
  await admin.command({ enableSharding: DB, primaryShard: 's1' })
  await admin.command({ balancerStop: 1 }) // chunks are moved by hand, so results repeat
  const db = router.db(DB)

  console.log('\n--- The unique index that cannot be sharded')
  await db.collection('probe').createIndex({ dedupeKey: 1 }, { unique: true })
  await db.collection('probe').createIndex({ 'sources.source': 1 }, { unique: true, sparse: true })
  const refused = await admin
    .command({ shardCollection: `${DB}.probe`, key: { dedupeKey: 1 } })
    .then(() => null, (error) => error.message)
  check('MongoDB refuses to shard jobs while sources is unique', refused !== null, refused?.slice(0, 140))
  await db.collection('probe').drop()

  const env = {
    ...process.env,
    NODE_ENV: 'development',
    PORT: String(PORTS.api),
    MONGODB_URI: URI,
    REDIS_URL: `redis://127.0.0.1:${PORTS.noRedis}`, // none: only MongoDB is under test
    CLIENT_ORIGIN: 'http://localhost:5173',
    JWT_ACCESS_SECRET: randomBytes(48).toString('hex'),
    LOG_LEVEL: 'error',
    SMTP_HOST: '',
    MONGO_SHARDED: 'true',
  }
  const log = openSync(path.join(RUN, 'api.log'), 'w')
  run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'src/server.ts'], {
    cwd: SERVER,
    env,
    stdio: ['ignore', log, log],
  })
  if (!(await until(async () => (await call('GET', '/health')).status > 0)))
    throw new Error('API did not start')

  const hasIndex = async (collection, name) =>
    (await db.collection(collection).indexes()).find((index) => index.name === name)
  const indexed = await until(async () =>
    Boolean(
      (await hasIndex('jobs', 'sources.source_1_sources.externalId_1')) &&
        (await hasIndex('jobs', 'dedupeKey_1')) &&
        (await hasIndex('applications', 'userId_1_jobId_1')) &&
        (await hasIndex('applications', 'userId_1_status_1_updatedAt_-1')) &&
        (await hasIndex('searchmatches', 'savedSearchId_1_jobId_1')),
    ),
  )
  check('app created its indexes through mongos', indexed)

  const keys = { applications: { userId: 1 }, searchmatches: { savedSearchId: 1 }, jobs: { dedupeKey: 1 } }
  for (const [name, key] of Object.entries(keys))
    await admin.command({ shardCollection: `${DB}.${name}`, key })
  check('applications, searchmatches and jobs are sharded', true)

  console.log('\n--- Seeding and spreading data')
  const register = async (name) => {
    const result = await call('POST', '/auth/register', {
      body: { name, email: `${name}-${Date.now()}@example.com`, password: 'Shard-pass-123' },
    })
    if (result.status !== 201)
      throw new Error(`register: ${result.status} ${JSON.stringify(result.data)}`)
    const { accessToken } = result.data
    const me = await call('GET', '/me', { token: accessToken })
    return { accessToken, user: me.data }
  }
  const alice = await register('alice')
  await sleep(1100)
  const bob = await register('bob')

  const now = new Date()
  const roles = ['React Developer', 'Node Developer', 'Data Analyst', 'Product Designer']
  await db.collection('jobs').insertMany(
    Array.from({ length: 20_000 }, (_, i) => ({
      dedupeKey: sha(`seed-${i}`),
      sources: [{ source: 'remotive', externalId: `seed-${i}`, url: 'https://example.com' }],
      title: `Sample ${roles[i % roles.length]} ${i}`,
      company: `Sample Co ${i % 500}`,
      location: 'Remote', remote: true, description: '', tags: [],
      postedAt: new Date(now - i * 60_000), fetchedAt: now,
    })),
  )
  const users = Array.from({ length: 200 }, (_, i) => idAt(i < 100 ? -30 : 30))
  await db.collection('applications').insertMany(
    users.flatMap((userId) =>
      Array.from({ length: 20 }, (_, i) => ({
        userId, title: `Sample role ${i}`, company: 'Sample Co', status: 'saved',
        notes: [], statusHistory: [], createdAt: now, updatedAt: now,
      })),
    ),
  )

  const split = async (name, middle) => {
    await admin.command({ split: `${DB}.${name}`, middle })
    await admin.command({ moveChunk: `${DB}.${name}`, find: middle, to: 's2', _waitForDelete: true })
  }
  // Users up to Alice stay on shard 1; Bob and later users go to shard 2.
  await split('applications', { userId: new ObjectId(bob.user.id) })
  await split('jobs', { dedupeKey: '8' }) // keys are hex hashes, so this is the midpoint
  await split('searchmatches', { savedSearchId: idAt(0) })

  const shard1 = (await connect(PORTS.s1)).db(DB)
  const shard2 = (await connect(PORTS.s2)).db(DB)
  for (const name of ['applications', 'jobs']) {
    const [a, b] = await Promise.all(
      [shard1, shard2].map((s) => s.collection(name).countDocuments()),
    )
    check(`${name} are on both shards`, a > 0 && b > 0, `shard 1: ${a}, shard 2: ${b}`)
  }

  console.log('\n--- The app through mongos')
  const job = await db.collection('jobs').findOne({ dedupeKey: { $gte: '8' } })
  const save = (who) =>
    call('POST', '/applications', { token: who.accessToken, body: { jobId: String(job._id) } })
  const burst = await Promise.all(Array.from({ length: 10 }, () => save(bob)))
  const ids = new Set(burst.map((r) => r.data?.id))
  const stored = await db.collection('applications')
    .countDocuments({ userId: new ObjectId(bob.user.id), jobId: job._id })
  check('10 simultaneous saves make one application', ids.size === 1 && stored === 1,
    `statuses ${[...new Set(burst.map((r) => r.status))]}, stored ${stored}`)
  const mine = await save(alice)
  const route = `/applications/${mine.data?.id}`
  const token = alice.accessToken
  const moved = await call('PATCH', route, { token, body: { status: 'applied' } })
  const noted = await call('POST', `${route}/notes`, { token, body: { text: 'hello' } })
  check('save, change status and add a note', mine.status === 201 && moved.status === 200 && noted.status === 200,
    `${mine.status}/${moved.status}/${noted.status}`)
  const summary = await call('GET', '/applications/summary', { token })
  check('summary aggregation answers', summary.status === 200, JSON.stringify(summary.data).slice(0, 120))
  const removed = await call('DELETE', route, { token })
  check('delete an application', removed.status === 200 && (await call('GET', route, { token })).status === 404,
    `${removed.status}`)
  const search = await call('POST', '/saved-searches', {
    token,
    body: { name: 'React', query: 'react', location: '', remoteOnly: false, sources: [], notifyEmail: false },
  })
  const matches = await call('GET', `/saved-searches/${search.data?.id}/matches?limit=50`, { token })
  check('saved search matches jobs across shards', search.status === 201 && matches.data?.data.length === 50,
    `${search.status}, ${matches.data?.data?.length} on page 1`)

  console.log('\n--- Job ingest and dedupe')
  await mongoose.connect(URI, { autoIndex: false })
  const listing = (source, externalId, title) => ({
    source, externalId, title, url: 'https://example.com', company: 'Lab Co', location: 'Pune',
    remote: false, descriptionHtml: '', tags: [], salaryMin: null, salaryMax: null,
    salaryCurrency: null, postedAt: new Date(),
  })
  await upsertJobs([listing('remotive', 'lab-1', 'Lab Engineer')])
  await upsertJobs([listing('arbeitnow', 'lab-2', 'Lab Engineer')])
  const merged = await db.collection('jobs').find({ company: 'Lab Co' }).toArray()
  check('same job from two sources is stored once', merged.length === 1 && merged[0].sources.length === 2,
    `${merged.length} job(s)`)
  await upsertJobs([listing('remotive', 'lab-1', 'Senior Lab Engineer')])
  const copies = await db.collection('jobs')
    .countDocuments({ sources: { $elemMatch: { source: 'remotive', externalId: 'lab-1' } } })
  check('trade-off confirmed: a retitled listing is now stored twice', copies === 2, `${copies} copies`)

  console.log('\n--- Query routing')
  const plan = async (cursor) => {
    const { queryPlanner } = await cursor.explain('queryPlanner')
    return { stage: queryPlanner.winningPlan.stage, shards: queryPlanner.winningPlan.shards.length }
  }
  const byUser = await plan(db.collection('applications').find({ userId: new ObjectId(bob.user.id) }))
  const byKey = await plan(db.collection('jobs').find({ dedupeKey: sha('seed-1') }))
  const byWord = await plan(db.collection('jobs').find({ title: /react/i }).sort({ postedAt: -1 }))
  const byId = await plan(db.collection('jobs').find({ _id: job._id }))
  check("one user's applications go to one shard", byUser.shards === 1, `${byUser.stage}`)
  check('job lookup by dedupeKey goes to one shard', byKey.shards === 1, `${byKey.stage}`)
  check('keyword search has to ask both shards', byWord.shards === 2, `${byWord.stage}`)
  check('job lookup by _id has to ask both shards', byId.shards === 2, `${byId.stage}`)

  console.log('\n--- Shard 2 goes down')
  const down = children[2]
  kill(down)
  await sleep(3000)
  const a = await call('GET', '/applications', { token: alice.accessToken })
  const b = await call('GET', '/applications', { token: bob.accessToken })
  const s = await call('POST', '/saved-searches', {
    token: alice.accessToken,
    body: { name: 'Node', query: 'node', location: '', remoteOnly: false, sources: [], notifyEmail: false },
  })
  check('user on shard 1 can still read their applications', a.status === 200, `${a.status}`)
  check('user on shard 2 gets an error', b.status !== 200, `${b.status} ${b.data?.error?.code}`)
  check('a search across all jobs fails', s.status !== 201, `${s.status} ${s.data?.error?.code}`)
  mongod('s2', '--shardsvr')
  check('shard 2 comes back and its user recovers',
    await until(async () => (await call('GET', '/applications', { token: bob.accessToken })).status === 200, 90_000))
}

try {
  await main()
} catch (error) {
  failures += 1
  console.log(`FAIL  lab error: ${error.message}`)
} finally {
  await mongoose.disconnect()
  await Promise.all(clients.map((client) => client.close().catch(() => {})))
  children.reverse().forEach(kill)
  console.log(`\n${failures} failure(s). Logs and data: ${RUN}`)
  process.exit(failures ? 1 : 0)
}
