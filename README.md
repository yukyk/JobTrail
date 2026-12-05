# JobTrail

A job search and application tracker: search public job APIs, save listings to a pipeline and get reminded to follow up.

[![CI](https://github.com/yukyk/JobTrail/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yukyk/JobTrail/actions/workflows/ci.yml)

This is a portfolio project. It runs locally and is not deployed.

## Table of contents

- [Why I built it](#why-i-built-it)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [How I built it](#how-i-built-it)
- [Key engineering decisions](#key-engineering-decisions)
- [Security notes](#security-notes)
- [API overview](#api-overview)
- [Getting started](#getting-started)
- [Testing and CI](#testing-and-ci)
- [Project structure](#project-structure)
- [Limitations and next steps](#limitations-and-next-steps)
- [Data sources and attribution](#data-sources-and-attribution)
- [Author and license](#author-and-license)

## Why I built it

Job hunting means searching several job boards, seeing the same listing more than once, and losing track of what you applied to and when to follow up. JobTrail puts search and tracking in one place.

I also wanted to understand the MERN stack and MongoDB better. It only goes part of the way on MongoDB: see [what it uses and what it does not](#how-far-the-mongodb-use-goes). I used it to practise:

- authentication with rotating refresh tokens
- caching with Redis
- rate limiting and idempotent requests
- background jobs
- removing duplicates with unique indexes
- continuous integration

## Features

**Accounts**

- Register and log in with email and password. Registering logs you in.
- The session survives a page reload.
- Password reset by email, with a one-time link that lasts one hour.

**Job search**

- Search Remotive, Arbeitnow and (with API keys) Adzuna in one request.
- Filter by keywords, location, remote and source. Keywords match the job title and company.
- The same job from several listings is stored once, with a link to each.
- If a source fails, the others still return results and the page says they may be incomplete.

**Application pipeline**

- Save a listing, or add a job found elsewhere by hand.
- Board and table views, with a text filter.
- Delete an application, after a confirmation.
- Status changes follow fixed rules: saved, applied, assessment, interview, offer, plus rejected and withdrawn.
- Notes, status history and a follow-up date on each application.

**Saved searches and reminders**

- Saved searches collect matches, mark the unseen ones and link each to its job.
- A daily background run fetches new listings, and can email you when there are new matches.
- A follow-up date schedules a reminder email.

**Dashboard and interface**

- Summary figures, applications over time, status breakdown, pipeline funnel, upcoming follow-ups and recent activity.
- A short guided tour for new users, and a layout that works on phones.

**Planned (not built)**

- Edit the resume version and contact fields from the interface (the API already supports both)
- Swagger / OpenAPI page
- Deployment

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | React, Vite, TypeScript | Typed components and a fast build |
| State and data fetching | Redux Toolkit, RTK Query, React Router | One place for the in-memory token, with request caching and invalidation |
| Styling | Tailwind CSS, lucide-react, Recharts | Design tokens defined once; local icons and charts |
| Forms and validation | react-hook-form, Zod | The same schema style on client and server |
| Mock API | MSW | Let the frontend be built and tested before the backend existed |
| Backend | Node.js, Express, TypeScript | A small, explicit HTTP layer |
| Database | MongoDB with Mongoose | Documents fit job listings, and unique indexes enforce the rules |
| Cache and limits | Redis with ioredis | Search cache, rate-limit counters and idempotency keys, all with expiry |
| Queue | BullMQ | Delayed jobs, schedules and retries on top of Redis |
| Auth | JWT, bcryptjs | Short-lived access tokens; slow password hashing |
| Email | Nodemailer over SMTP | Changing provider is a configuration change |
| Logging | Pino | Structured logs with a request ID |
| Testing | Vitest, Supertest, React Testing Library | One test runner for both halves |
| CI | GitHub Actions | Lint, typecheck, test and build on every push and pull request to `main` |

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React + RTK Query"]
    API["API process<br/>Express"]
    Worker["Worker process<br/>BullMQ"]
    Mongo[("MongoDB")]
    Redis[("Redis<br/>cache, limits, queues")]
    Mail["Email provider<br/>SMTP"]

    subgraph Sources["Job sources"]
        Adzuna["Adzuna"]
        Remotive["Remotive"]
        Arbeitnow["Arbeitnow"]
    end

    Browser -->|"JSON over HTTP"| API
    API --> Mongo
    API -->|"cache, limits, add jobs"| Redis
    API -->|"on a cache miss"| Sources
    Redis -->|"deliver jobs"| Worker
    Worker --> Mongo
    Worker -->|"daily search"| Sources
    Worker -->|"send"| Mail
    API -.->|"only if the queue is down"| Mail
```

The API only adds jobs to the queues. A separate worker process runs them, so a slow mail server or job source in the background never holds up a request.

### Authentication

1. Register or login returns a 15-minute access token and sets a 7-day refresh token in an httpOnly cookie.
2. The client keeps the access token in memory only. On page load it calls `/auth/refresh` to restore the session.
3. On a 401, the client refreshes once, lets all waiting requests share that attempt, and retries. A Web Lock stops two tabs refreshing at once.
4. Every refresh replaces the refresh token. All tokens from one login share a family.
5. If a spent token is presented again, the whole family is revoked.

### Job search: cache-aside and dedupe

1. The API builds a cache key from the search and returns the cached list of job IDs if there is one (10 minutes).
2. Otherwise it asks each selected source that has not been fetched in the last 6 hours. A `SET NX` marker stops parallel searches fetching twice. Each request times out after 8 seconds.
3. Results are converted to one shape, HTML descriptions become plain text, and a dedupe key is hashed from the cleaned title, company and location.
4. Jobs are upserted into MongoDB. The unique index on the key guarantees one record per job.
5. MongoDB is then searched, and the IDs are cached. Pages use a cursor of sort value and ID, not an offset.

### Idempotent application creation

- A partial unique index on `{userId, jobId}` means saving the same job twice returns the existing application, even for simultaneous requests.
- `POST /applications` also accepts an `Idempotency-Key` header. The stored response is replayed for 24 hours. Reusing a key with a different body returns 422. The manual "add application" form sends this header.

### Background jobs

| Queue | What it does | Retries |
|---|---|---|
| `email` | Sends password reset, reminder and digest emails | 5 attempts, exponential backoff from 30 s |
| `saved-searches` | A daily schedule (default 07:00 server time) adds one job per saved search, which fetches, matches and optionally emails a digest | 3 attempts, from 1 min |
| `reminders` | A delayed job per application, replaced when the date changes. The worker re-checks the application before sending | 3 attempts, from 1 min |

### Data model

| Collection | Holds | Important indexes |
|---|---|---|
| User | Name, email, password hash, reset token hash and expiry | unique `email` |
| RefreshToken | Token hash, family, expiry, revocation | unique `tokenHash`; `{userId, familyId}`; TTL on `expiresAt` |
| Job | One normalised job with a `sources[]` list | unique `dedupeKey`; unique sparse `{sources.source, sources.externalId}`; `{postedAt, _id}` |
| Application | A copy of the job details, status, history, notes, follow-up date | partial unique `{userId, jobId}`; `{userId, status, updatedAt}`; `{userId, updatedAt, _id}`; `{followUpAt}` (not used by the reminder queue) |
| SavedSearch | Search criteria and email preference | `{userId, createdAt}` |
| SearchMatch | A job matched by a saved search, seen or unseen | unique `{savedSearchId, jobId}`; `{savedSearchId, seen, createdAt, _id}` |

### How far the MongoDB use goes

**Used**

- Unique, partial, sparse, compound and TTL indexes.
- Embedded arrays for notes, status history and job sources.
- Atomic single-document updates with `findOneAndUpdate`, and batched upserts with `bulkWrite`.
- One aggregation pipeline: application counts per status.

**Weak spots**

- Keyword and location search use case-insensitive, unanchored regular expressions. An index cannot narrow these down well, so they would slow down as the job collection grows.
- The dashboard does not use the aggregation endpoint. The browser loads every application and calculates the figures itself.
- The `{followUpAt}` index is not used by the reminder queue.
- I have not checked query plans with `explain()` or tested with a large data set.

**Not used**

- Sharding in normal running. I tried it only as a [local two-shard experiment](docs/sharding.md).
- Replication settings such as read preference or write concern. Nothing beyond the defaults or what the connection string sets.
- Multi-document transactions.
- Text indexes or Atlas Search.

More detail is in [docs/architecture.md](docs/architecture.md) and [docs/spec.md](docs/spec.md).

## How I built it

I built the frontend first against a mock API written with MSW. The Zod schemas in `client/src/api/contract.ts` describe the requests and responses, and the real backend was written to match them. Switching from mocks to the real API is one environment variable.

| Phase | Scope |
|---|---|
| F1, F2 | Design tokens and the landing page |
| F3 | Auth screens, silent refresh and route guards, on mocks |
| F4 | Dashboard, search, pipeline, saved searches and settings, on mocks, followed by a redesign of the app shell with a guided tour |
| F5 | Tests, CI, charts and polish |
| M0 | Server skeleton, health check, CI for the server |
| M1 | Authentication with refresh rotation and reuse detection |
| M2 | Job providers, dedupe, search and caching |
| M3 | Application pipeline |
| M4 | Rate limits, idempotency keys and saved searches |
| M5 | BullMQ worker: email, daily searches, reminders |
| M6 | Real API by default, smoke test, documentation |

After M4 I removed email verification, so that email is used for password reset and notifications rather than as a gate to logging in.

### Challenges and fixes

| Problem | Fix |
|---|---|
| With reuse detection, two overlapping refreshes (two tabs, or React StrictMode) would look like token theft. I designed against this | One refresh function with a shared promise and a Web Lock on the client. On the server, the new token is created and the old one then claimed atomically |
| Keyword search also matched descriptions, which returned unrelated jobs listed by date | Keywords must now start a word in the title or company name |
| Logged-out visitors were redirected to `/login` from the landing page | A 401 from an `/auth/` route no longer triggers a refresh and "session expired" redirect |
| Node could fail to resolve a MongoDB Atlas `mongodb+srv://` address (`querySrv ECONNREFUSED`) | Use the standard `mongodb://` connection string; noted in `server/.env.example` |
| BullMQ needs Redis never to evict its keys, and ignores a new job whose ID already exists | Redis runs with `noeviction`; rescheduling a reminder removes the old job first |
| A browser pass against the real API found a duplicate React key, job cards overlapping on narrow screens and a missing favicon | All three fixed in M6 |

## Key engineering decisions

| Decision | Why | Alternative rejected |
|---|---|---|
| Access token in memory, refresh token in an httpOnly cookie | Scripts cannot read the long-lived token, and nothing is persisted in the browser | Storing tokens in `localStorage` |
| Refresh rotation with family revocation on reuse | A stolen token is detected when either party uses it again | A server-side grace period, which weakens detection |
| bcrypt for passwords, SHA-256 for random tokens | Passwords need a slow hash; 256-bit random tokens do not | Storing raw tokens |
| One job with a `sources[]` list, keyed by a hash | The unique index guarantees no duplicates | Merging at query time |
| Cache a list of job IDs, not whole results | Small entries, and job data stays in one place | Calling the sources on every search |
| Fixed-window rate limits that fail open | Easy to explain, and a Redis outage does not lock users out | A sliding window; failing closed |
| A partial unique index as the final guarantee for saves | Holds even for simultaneous requests | Checking before inserting |
| Another user's record returns 404 | Does not confirm that it exists | 403 |
| Separate worker process | Either process can restart alone | Running jobs inside the API |
| If the queue is unavailable, email is sent directly | Password reset keeps working without Redis | Failing the request |

The full log is in [docs/architecture.md](docs/architecture.md).

## Security notes

- **Passwords** are hashed with bcrypt (cost 12). They must be at least 8 characters and at most 72 bytes.
- **Access tokens** are HS256 JWTs lasting 15 minutes, held only in memory.
- **Refresh tokens** are random, stored only as SHA-256 hashes, and sent as a cookie that is httpOnly, SameSite=Lax, limited to the `/api/v1/auth` path, and Secure in production.
- **Password reset** gives the same response whether or not the email exists. The token is stored as a hash, works once, expires after an hour and revokes every refresh token. An access token already issued stays valid until it expires.
- **Rate limits:** login 10 per 15 minutes per IP and email; register and forgot-password 5 per hour per IP; search 30 per minute per user. Over the limit returns 429 with `Retry-After`. If Redis is down the limiter allows requests and logs a warning.
- **Validation:** Zod checks request bodies and queries. Strict string types block query-operator injection, and search input is escaped before it is used in a pattern. Manual job links must be `http` or `https`.
- **Job descriptions** are converted to plain text before storage.
- **Ownership:** applications and saved searches are only visible to their owner.
- **HTTP:** Helmet headers, a CORS allowlist from `CLIENT_ORIGIN`, and a 100 kB body limit.
- **Logging:** the authorization header and cookies are redacted. Errors share one shape with a request ID, and internal error messages are not returned to the client.
- **Secrets** come from environment variables. `.env` files are ignored by git.

Not covered: registration does reveal that an email is already registered, and there is no separate CSRF token.

## API overview

All routes are under `/api/v1`. There is no Swagger or OpenAPI page.

| Method and path | Purpose | Auth |
|---|---|---|
| `GET /health` | MongoDB and Redis status | no |
| `POST /auth/register` | Create an account and log in | no |
| `POST /auth/login` | Log in | no |
| `POST /auth/refresh` | Rotate the refresh token, get a new access token | cookie |
| `POST /auth/logout` | Revoke the session | cookie |
| `POST /auth/forgot-password` | Email a reset link | no |
| `POST /auth/reset-password` | Set a new password with a reset token | token |
| `GET /me` | Current user | yes |
| `GET /jobs/search` | Search jobs (`q`, `location`, `remote`, `sources`, `limit`, `cursor`) | yes |
| `GET /jobs/:id` | One job | yes |
| `GET /saved-searches`, `POST /saved-searches` | List or create saved searches | yes |
| `PATCH /saved-searches/:id`, `DELETE /saved-searches/:id` | Edit or delete one | yes |
| `GET /saved-searches/:id/matches` | Matches, unseen first | yes |
| `POST /saved-searches/:id/matches/seen` | Mark matches as seen | yes |
| `GET /applications`, `POST /applications` | List or create applications | yes |
| `GET /applications/summary` | Count per status | yes |
| `GET /applications/:id` | One application | yes |
| `PATCH /applications/:id`, `DELETE /applications/:id` | Update or delete | yes |
| `POST /applications/:id/notes` | Add a note | yes |

Errors look like `{ "error": { "code", "message", "details", "requestId" } }`; `details` is present for validation errors. Job, application and match lists return `{ data, nextCursor }`.

## Getting started

### Prerequisites

- Node.js 24 (the version CI uses)
- MongoDB: a local `mongod` or a MongoDB Atlas cluster
- Redis with `maxmemory-policy noeviction`. On Windows, run it inside WSL2.

In the shell where Redis runs, check the policy and set it if needed:

```bash
redis-cli config get maxmemory-policy
redis-cli config set maxmemory-policy noeviction
```

The second command lasts until Redis restarts. To keep it, set `maxmemory-policy noeviction` in `redis.conf`.

### Install

```bash
git clone https://github.com/yukyk/JobTrail.git
cd JobTrail

cd server
npm ci
cp .env.example .env

cd ../client
npm ci
cp .env.example .env
```

### Server environment variables (`server/.env`)

| Variable | Example or default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` or `production` |
| `PORT` | `4000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/jobtrail` | If Atlas fails with `querySrv ECONNREFUSED`, use the standard `mongodb://` string |
| `REDIS_URL` | `redis://127.0.0.1:6379` | |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separated. Email links use the first |
| `LOG_LEVEL` | `info` | |
| `JWT_ACCESS_SECRET` | empty, required | At least 32 characters (command below) |
| `JWT_ACCESS_TTL` | `15m` | |
| `REFRESH_TTL_DAYS` | `7` | |
| `COOKIE_DOMAIN` | empty | |
| `SMTP_HOST` | empty | Empty in development uses a throwaway [Ethereal](https://ethereal.email) inbox. Required in production |
| `SMTP_PORT` | `587` | |
| `SMTP_USER`, `SMTP_PASS` | empty | |
| `MAIL_FROM` | `"JobTrail <no-reply@jobtrail.local>"` | Sender |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | empty | Optional free keys from [developer.adzuna.com](https://developer.adzuna.com) |
| `ADZUNA_MONTHLY_BUDGET` | `800` | Calls allowed per month |
| `SAVED_SEARCH_CRON` | `0 7 * * *` | When saved searches run, server time |

Generate a secret and paste it into `JWT_ACCESS_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Client environment variables (`client/.env`)

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000/api/v1` | Where the API lives |
| `VITE_USE_MOCKS` | `false` | `true` runs without a backend |

### Run everything with one command

On Windows, from the repository root:

```bash
npm run dev   # Redis, API, worker and client
```

`npm run dev` ([scripts/dev.mjs](scripts/dev.mjs)):

- installs missing dependencies, and creates `server/.env` from the example, then stops so you can fill it in (`client/.env` you copy yourself);
- starts Redis in the WSL distro `Ubuntu` if it does not answer, and keeps WSL awake while it runs;
- adds `--use-system-ca` to `NODE_OPTIONS`, so Node also trusts the Windows certificate store (fixes `SELF_SIGNED_CERT_IN_CHAIN` with SMTP);
- explains a busy port or an unreachable MongoDB in plain words.

Press Ctrl+C to stop everything. Redis itself is left running. Redis must already be installed in WSL (`sudo apt install redis-server`), and MongoDB is not started for you.

### Run (real mode)

To run the parts separately instead, use three terminals, each starting in the repository root.

```bash
cd server && npm run dev          # API on http://localhost:4000
```

```bash
cd server && npm run dev:worker   # emails, daily searches, reminders
```

```bash
cd client && npm run dev          # http://localhost:5173
```

Check the API at `http://localhost:4000/api/v1/health`. Without the worker, queued emails, including password reset, are not sent. With Ethereal, the email preview link appears in the worker's log.

For a production-style run, use `npm run build` in `server/`, then `npm start` and `npm run start:worker`.

### Run (mock mode)

Set `VITE_USE_MOCKS=true` in `client/.env` and run only the client. Data is sample data held in the browser. The demo login below exists in mock mode only:

- Email: `demo@jobtrail.dev`
- Password: `Demo1234`

## Testing and CI

| Area | What is tested |
|---|---|
| Auth | Register, login, refresh and logout; token reuse; password reset, expiry and session revocation; login rate limit |
| Search | Dedupe key and merging, cache hit, partial results, cursor paging, keyword matching, provider parsing |
| Applications | Concurrent saves, idempotency keys, status rules, ownership, paging, validation |
| Saved searches | No repeat matches, unseen-first paging, rebuilding on edit, ownership |
| Background jobs | Retry with backoff, a job surviving a worker restart, reminder rescheduling and skipping, daily digest |
| Client | Single shared refresh, session expiry and cache clearing, full pagination, follow-up dates, status rules, dashboard calculations, mock contract, delete confirmations, a search-and-save smoke test |
| Main flow | `server/src/smoke.test.ts`: register, log in, search, save, move status, summary |

Run in `client/` and in `server/`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Server tests need MongoDB and Redis running, and read `server/.env`. They use databases whose names end in `_test` and use fake job providers.

On Windows, a server test process sometimes exits with code `3221226505` (`0xC0000409`) before its tests run. In 10 local runs of the full suite it happened in 4. The cause is not known; running again usually passes.

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests to `main`:

- **client job:** install, lint, typecheck, test and build, with mocks enabled.
- **server job:** the same steps with MongoDB and Redis service containers, then starts the built API and checks `/health`, and starts the built worker.

## Project structure

```
client/                 React app
  src/api/              API contract (Zod), RTK Query endpoints, refresh logic
  src/app/              store, hooks, session bootstrap
  src/components/       UI by area: auth, jobs, pipeline, charts, layout, tour
  src/features/         auth state
  src/lib/              small helpers and constants
  src/mocks/            MSW mock API and sample data
  src/pages/            one component per route
  src/sections/         landing page sections
  src/test/             test setup
server/                 API and worker
  src/config/           environment, logger, MongoDB, Redis, mail, queue connections
  src/middleware/       auth, validation, rate limit, idempotency, errors, request ID
  src/modules/          features: auth, users, jobs, applications, savedSearches, health
  src/queues/           BullMQ queues and job processors
  src/testing/          in-memory fakes for tests
  src/utils/            cursors and tokens
docs/                   specification, architecture and decisions, design reference
.github/workflows/      CI
```

Entry points: `server/src/server.ts` (API), `server/src/worker.ts` (worker) and `client/src/main.tsx`.

## Limitations and next steps

**Known limitations**

- Not deployed. Cookie and proxy settings would need review first.
- Without Adzuna keys there are few or no Indian listings.
- A search that misses the cache waits for the job sources before it answers.
- Search covers only what the sources return, matches title and company only, and keeps the newest 200 results.
- Only the first page of Arbeitnow and Adzuna results is fetched. Remotive delays its listings by 24 hours.
- Creating or editing a saved search matches jobs already stored. New listings arrive with searches and the daily run.
- A follow-up is shown as a calendar day, but its reminder email is sent from midnight UTC on that day. A follow-up saved while Redis is down gets no reminder.
- The server tests can crash intermittently on Windows (see [Testing and CI](#testing-and-ci)).
- Rate limits use fixed windows, so a short burst across a window boundary can pass.
- An access token already issued stays valid for up to 15 minutes after a password reset.
- Registration reveals whether an email is already registered.

**What I would do next**

- Measure the main queries with `explain()` on a large sample data set, then improve search and move the dashboard figures into aggregation pipelines.
- Study replication, and the weak points found in the [sharding experiment](docs/sharding.md).
- Add resume version and contact to the interface.
- Find the cause of the Windows test crash.
- Add an OpenAPI page.
- Deploy it, after reviewing cookie, proxy and email settings.
- Fetch more than the first page from the sources that support it.

## Data sources and attribution

| Source | Coverage | Key |
|---|---|---|
| [Adzuna](https://www.adzuna.in) (Jobs by Adzuna) | India | required, free |
| [Remotive](https://remotive.com) | Remote jobs worldwide | none |
| [Arbeitnow](https://www.arbeitnow.com) | Europe and remote, mostly technology | none |

Each listing names its source and links back to the original. JobTrail uses the sources' APIs, does not scrape websites and does not republish listings elsewhere.

## Author and license

Built by [yukyk](https://github.com/yukyk).

No license has been chosen, so no permission to reuse the code is granted.
