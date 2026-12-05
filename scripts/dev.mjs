// `npm run dev` from the repo root: Redis (in WSL), API, worker and client together.
// Node built-ins only, so it works on a fresh clone with nothing installed at the root.
import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseEnv, stripVTControlCharacters, styleText } from 'node:util'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SERVER = path.join(ROOT, 'server')
const CLIENT = path.join(ROOT, 'client')
const DISTRO = 'Ubuntu'
const CLIENT_PORT = 5173
const REDIS_WAIT_MS = 15_000
const GRACE_MS = 5000
const windows = process.platform === 'win32'

const say = (text) => console.log(`${styleText('bold', '[dev]')} ${text}`)
const warn = (text) => console.log(styleText('yellow', `[dev] WARNING: ${text}`))

function fail(text) {
  console.error(styleText('red', `[dev] ${text}`))
  process.exit(1)
}

/** Trusts the Windows certificate store as well. Certificate checks stay on. */
function childEnv() {
  const env = { ...process.env }
  // Output is piped, so colour has to be asked for. Setting both variables makes Node warn.
  if (!('NO_COLOR' in env)) env.FORCE_COLOR = '1'
  const flag = '--use-system-ca'
  if (!process.allowedNodeEnvironmentFlags.has(flag)) {
    warn(`this Node version does not support ${flag}; use Node 24 if email fails on certificates.`)
  } else if (!env.NODE_OPTIONS?.includes(flag)) {
    env.NODE_OPTIONS = `${env.NODE_OPTIONS ?? ''} ${flag}`.trim()
  }
  return env
}

const env = childEnv()

// Running npm's own script with node avoids a shell, and its "Terminate batch job?" prompt.
function npmCommand(args) {
  const cli = process.env.npm_execpath
  return cli
    ? [process.execPath, [cli, ...args], {}]
    : [`npm ${args.join(' ')}`, [], { shell: true }]
}

function install(dir) {
  if (existsSync(path.join(dir, 'node_modules'))) return
  say(`Installing dependencies in ${path.basename(dir)}/ ...`)
  const [command, args, options] = npmCommand(['install'])
  const result = spawnSync(command, args, { ...options, cwd: dir, env, stdio: 'inherit' })
  if (result.status !== 0)
    fail(`npm install failed in ${path.basename(dir)}/. See the output above.`)
}

function checkEnvFiles() {
  if (!existsSync(path.join(SERVER, '.env'))) {
    copyFileSync(path.join(SERVER, '.env.example'), path.join(SERVER, '.env'))
    fail(
      [
        'Created server/.env from server/.env.example. Fill in these, then run `npm run dev` again:',
        '  JWT_ACCESS_SECRET  required. Generate one with:',
        `                     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`,
        '  MONGODB_URI        the default expects MongoDB on this machine; replace it for Atlas.',
      ].join('\n'),
    )
  }
  if (!existsSync(path.join(CLIENT, '.env'))) {
    fail('client/.env is missing. Copy client/.env.example to client/.env, then run again.')
  }
}

/** Resolves true if `probe` reports success on a TCP connection within a second. */
function connects(host, port, probe = (socket, done) => done(true)) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port })
    const done = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(1000, () => done(false))
    socket.on('error', () => done(false))
    socket.on('connect', () => probe(socket, done))
  })
}

const portInUse = async (port) =>
  (await Promise.all(['127.0.0.1', '::1'].map((host) => connects(host, port)))).includes(true)

async function checkPorts(apiPort) {
  for (const [port, name] of [
    [apiPort, 'the API'],
    [CLIENT_PORT, 'the client'],
  ]) {
    if (await portInUse(port)) {
      fail(
        `Port ${port}, needed by ${name}, is already in use. Another copy of the app is probably ` +
          `running. Close it, or find the process with:  netstat -ano | findstr :${port}`,
      )
    }
  }
}

function redisAnswers(url) {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const port = Number(url.port || 6379)
  // A TLS Redis cannot be sent a plain PING, so reaching it is enough.
  if (url.protocol === 'rediss:') return connects(host, port)
  return connects(host, port, (socket, done) => {
    socket.once('data', (data) => done(/^(\+PONG|-NOAUTH)/.test(String(data))))
    socket.write('PING\r\n')
  })
}

const wslEnv = { ...process.env, WSL_UTF8: '1' }

/** Returns why WSL cannot be used, or null if it can. */
function wslProblem() {
  if (!windows) return 'WSL steps are skipped: this is not Windows.'
  const list = spawnSync('wsl', ['-l', '-q'], { env: wslEnv, encoding: 'utf8', timeout: 20_000 })
  if (list.error || list.status !== 0) {
    return 'WSL is not available. Install it from an administrator terminal with:  wsl --install'
  }
  const distros = list.stdout.replaceAll('\0', '').split(/\r?\n/)
  if (distros.some((name) => name.trim() === DISTRO)) return null
  return `The WSL distro "${DISTRO}" is not installed. Install it with:  wsl --install -d ${DISTRO}`
}

const children = []
let stopping = false

const running = (child) => child.exitCode === null && child.signalCode === null

function killTree(child) {
  if (!running(child) || !child.pid) return
  if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGTERM')
}

async function stop(code, grace = 0) {
  if (stopping) return
  stopping = true
  say('Stopping ...')
  // After Ctrl+C the apps received it too, and get a moment to close their connections.
  const deadline = Date.now() + grace
  while (Date.now() < deadline && children.some((c) => c.isApp && running(c))) await sleep(100)
  children.forEach(killTree)
  process.exit(code)
}

process.on('SIGINT', () => stop(0, GRACE_MS))
process.on('SIGBREAK', () => stop(0, GRACE_MS))
process.on('SIGTERM', () => stop(0))
process.on('SIGHUP', () => stop(0)) // the terminal window was closed
process.on('exit', () => children.forEach(killTree))

/** WSL shuts an idle distro down, taking Redis with it. A sleeping process prevents that. */
function keepWslAwake() {
  const child = spawn('wsl', ['-d', DISTRO, '--', 'sleep', 'infinity'], { stdio: 'ignore' })
  child.on('error', (error) => warn(`could not keep WSL awake: ${error.message}`))
  child.on('exit', async () => {
    await sleep(500)
    if (!stopping) warn('the WSL keepalive stopped, so WSL may shut down and take Redis with it.')
  })
  children.push(child)
}

async function ensureRedis(redisUrl) {
  const problem = wslProblem()
  if (problem) warn(problem)
  else keepWslAwake()

  let url
  try {
    url = new URL(redisUrl)
  } catch {
    return warn('REDIS_URL in server/.env is not a valid URL.')
  }
  if (await redisAnswers(url)) return say('Redis is running.')

  const degraded =
    'Continuing without Redis. The API still works, but caching, rate limits and background ' +
    'jobs do not until Redis is back.'
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    return warn(`Redis at ${url.host} does not answer. ${degraded}`)
  }
  if (problem) return warn(`Redis does not answer. ${degraded}`)

  say(`Redis does not answer. Starting it in WSL (${DISTRO}) ...`)
  const deadline = Date.now() + REDIS_WAIT_MS
  const start = spawnSync('wsl', ['-d', DISTRO, '-u', 'root', 'service', 'redis-server', 'start'], {
    env: wslEnv,
    encoding: 'utf8',
    timeout: REDIS_WAIT_MS,
  })
  if (start.status !== 0) {
    const output = `${start.stdout ?? ''}${start.stderr ?? ''}`.trim()
    warn(`could not start redis-server in WSL. ${output || start.error?.message || ''}`)
  }
  while (Date.now() < deadline && !stopping) {
    if (await redisAnswers(url)) return say('Redis is running.')
    await sleep(500)
  }
  warn(`Redis still does not answer at ${url.host}. ${degraded}`)
}

const HINTS = [
  {
    pattern: /EADDRINUSE|Port \d+ is already in use/,
    text: 'A port is already in use. Close the other program using it (often an earlier copy of this app), then run `npm run dev` again.',
  },
  {
    pattern:
      /Mongo(ose)?ServerSelectionError|MongoNetworkError|querySrv|bad auth|ECONNREFUSED \S*:27017/,
    text: [
      'MongoDB cannot be reached. Check MONGODB_URI in server/.env, then:',
      '  - Atlas: is your current IP in the Network Access list, and are the user and password right?',
      '  - Atlas with "querySrv ECONNREFUSED": use the standard mongodb:// string instead.',
      '  - Local: is mongod running?',
      '  - Is the network, VPN or firewall blocking the connection?',
      'Then press Ctrl+C and run `npm run dev` again.',
    ].join('\n'),
  },
]
const explained = new Set()

function explain(line) {
  const hint = HINTS.find((h) => h.pattern.test(stripVTControlCharacters(line)))
  if (!hint || explained.has(hint)) return
  explained.add(hint)
  // Printed a moment later, so it lands below the error instead of inside it.
  setTimeout(() => console.log(styleText('yellow', `\n[dev] ${hint.text}\n`)), 500)
}

function startApp(name, color, dir, args) {
  const [command, commandArgs, options] = npmCommand(args)
  const child = spawn(command, commandArgs, {
    ...options,
    cwd: dir,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.isApp = true
  const prefix = styleText(color, `[${name}]`)
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => {
      console.log(`${prefix} ${line}`)
      explain(line)
    })
  }
  child.on('error', (error) => warn(`could not start ${name}: ${error.message}`))
  child.on('close', async (code) => {
    // Ctrl+C ends the children too; give our own handler the chance to run first.
    await sleep(700)
    if (stopping) return
    warn(`${name} exited (code ${code}). Stopping everything else.`)
    stop(1)
  })
  children.push(child)
}

install(SERVER)
install(CLIENT)
checkEnvFiles()

const settings = { ...parseEnv(readFileSync(path.join(SERVER, '.env'), 'utf8')), ...process.env }
await checkPorts(Number(settings.PORT || 4000))
await ensureRedis(settings.REDIS_URL || 'redis://127.0.0.1:6379')

if (!stopping) {
  startApp('server', 'cyan', SERVER, ['run', 'dev'])
  startApp('worker', 'magenta', SERVER, ['run', 'dev:worker'])
  // Without --strictPort Vite would move to another port, which the API's CORS list rejects.
  startApp('client', 'green', CLIENT, ['run', 'dev', '--', '--strictPort'])
}
