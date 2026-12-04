# JobTrail: Spec (working name)

Status: v1, written 2026-12-03. Portfolio project. Keep scope small and FINISHED.
Owner is a fresher who must be able to explain every decision, so prefer simple, readable code.

## 1. What it is

A job search and application tracker. A user registers, searches jobs pulled from several public job APIs, saves jobs to a pipeline (Saved, Applied, Assessment, Interview, Offer, Rejected), and gets reminders. Saved searches run daily in the background and flag new matches.

**Headline engineering problem:** aggregate jobs from several flaky, rate-limited sources, dedupe them, and keep a reliable, retry-safe application pipeline.

## 2. Roles and scope

- Single role: `user`. Every resource is owned by a user. Authorization = ownership check (a user can only read or write their own saved searches and applications). There is no admin role.
- Out of scope: scraping LinkedIn or Naukri (terms violations, brittle), resume parsing, Socket.io, admin stats, Docker (keep it Docker-ready, see section 10).

## 3. Job sources (verified 2026-12-03, re-check terms before building)

| Source | Auth | Coverage | Notes |
|---|---|---|---|
| Adzuna | `app_id` + `app_key` (free signup) | India supported via `/jobs/in/search/{page}` | Free tier is rate-limited; one third-party guide says about 1,000 calls/month, the official portal is the authority. Terms require "Jobs by Adzuna" attribution. Paginated by path segment. |
| Remotive | none | Remote jobs, worldwide | Returns the whole feed in one response. Listings are delayed 24h by their terms. Attribution and link back to the original URL required. Do not poll often. Treat query params as unreliable and **filter locally**. |
| Arbeitnow | none | Europe and remote, tech heavy | Free, no key. Paginated with `?page=`. Asks users to link back and not abuse it. **Filter locally.** |

Plus **manual add**: the user can create an application from a pasted URL and typed details, for jobs found anywhere else.

Rules: show the source name and link back to the original listing on every job. Never republish listings to third-party sites. Fetch Remotive and Arbeitnow at most every few hours (Redis-cached feed). Guard the Adzuna budget with a Redis monthly counter and cache aggressively.

## 4. Data models (Mongoose)

**User**: `email` (unique, lowercase), `passwordHash` (bcrypt), `name`, `resetTokenHash`, `resetExpiresAt`, timestamps.
Reset tokens are random, only the SHA-256 hash is stored, and they expire.

**RefreshToken**: `userId`, `tokenHash`, `familyId`, `expiresAt`, `revokedAt`, `replacedByHash`, `userAgent`, `ip`.
Indexes: unique `tokenHash`; TTL on `expiresAt`; `{userId, familyId}`.
Reuse of an already-rotated token revokes the entire family (theft detection).

**Job** (shared, ingested): `dedupeKey` (hash of normalized title + company + location), `sources[]` (each `{source, externalId, url}`), `title`, `company`, `location`, `remote` (bool), `description`, `salaryMin/Max/currency`, `tags[]`, `postedAt`, `fetchedAt`.
Indexes: unique `dedupeKey`; unique sparse `{sources.source, sources.externalId}`; `{postedAt:-1, _id:-1}` for cursor paging; keywords match the start of words in `title` and `company` (no text index).
Why one canonical Job with a `sources[]` array: the same posting often appears on several boards. The unique `dedupeKey` makes dedupe a database guarantee, not an app-level check.

**SavedSearch**: `userId`, `name`, `query`, `location`, `remoteOnly`, `sources[]`, `notifyEmail` (bool), `lastRunAt`.
Index: `{userId, createdAt:-1}`.

**SearchMatch**: `savedSearchId`, `userId`, `jobId`, `seen` (bool), `createdAt`.
Index: unique `{savedSearchId, jobId}` so a daily run can never create duplicate matches.

**Application**: `userId`, `jobId` (nullable), a snapshot of `title, company, url, location` (so it survives even if the Job is removed, and so manual entries work), `status` (enum below), `appliedAt`, `followUpAt`, `resumeVersion`, `contact`, `notes[]` (`{text, at}`), `statusHistory[]` (`{from, to, at}`), timestamps.
Indexes: partial unique `{userId, jobId}` where `jobId` exists (saving the same job twice is a no-op, which gives idempotency for free); `{userId, status, updatedAt:-1}`; `{followUpAt}` for the reminder scan.
Status enum: `saved, applied, assessment, interview, offer, rejected, withdrawn`. Allowed transitions are defined in one small map in code. Any status may go to `rejected` or `withdrawn`.

## 5. API (`/api/v1`)

Conventions: JSON only; Zod validates every body, query and param; one error shape: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...], "requestId": "..." } }`; list endpoints use cursor pagination `?limit=20&cursor=...` and return `{ data: [...], nextCursor: string|null }`. The cursor encodes `(sortValue, _id)`, no skip/offset.

**Auth**
- `POST /auth/register` creates the user and logs them in: 201 `{accessToken}` plus the refresh cookie.
- `POST /auth/login` returns `{accessToken}` (15 min) and sets the httpOnly, SameSite, Secure (in prod) refresh cookie (7 days). Email verification is not required.
- `POST /auth/refresh` rotates the refresh token and returns a new access token.
- `POST /auth/logout` revokes the current token family and clears the cookie.
- `POST /auth/forgot-password` takes `{email}` and always returns 202 (no account enumeration). Limited to 5 per hour per IP. If the account exists, emails a link to the client at `/reset-password?token=...`, valid for 1 hour.
- `POST /auth/reset-password` takes `{token, newPassword}` (same password rules as register). The token works once. Revokes all of the user's refresh tokens.
- `GET /me`

**Jobs**
- `GET /jobs/search?q=&location=&remote=&sources=&limit=&cursor=` triggers (or reuses cached) provider fetches, upserts into Job, and returns a normalized, paginated list.
- `GET /jobs/:id`

**Saved searches**: `GET/POST /saved-searches`, `PATCH/DELETE /saved-searches/:id`, `GET /saved-searches/:id/matches` (paginated, unseen first), `POST /saved-searches/:id/matches/seen`.

**Applications**
- `POST /applications` with `{jobId}` or manual fields. Honors an `Idempotency-Key` header and the partial unique index.
- `GET /applications?status=&cursor=` (paginated)
- `GET /applications/:id`
- `PATCH /applications/:id` for status, followUpAt, resumeVersion, contact. Validates the transition and appends to `statusHistory`.
- `POST /applications/:id/notes`
- `DELETE /applications/:id`
- `GET /applications/summary` returns counts per status via an aggregation pipeline (the only aggregation, used for the dashboard).

**Ops**: `GET /health` returns Mongo and Redis ping status. Swagger/OpenAPI at `/docs` (polish is a nice-to-have).

## 6. Key flows

**Search (cache-aside).**
1. Normalize and validate params, build the key `jobs:search:{hash(params)}`.
2. Redis hit: return the cached list of job IDs, then load the jobs from Mongo.
3. Miss: call the chosen providers in parallel with `Promise.allSettled` and a per-provider timeout. A failing provider is skipped and reported in the response (`partial: true`), never a 500.
4. Normalize each result to the Job shape. Compute `dedupeKey`. Upsert with `bulkWrite` (unique `dedupeKey`; on conflict add to `sources[]`).
5. Cache the ID list with a TTL (10 min for search; provider feeds like Remotive cached for several hours).
6. Return a cursor-paginated page.
Invalidation is mostly TTL. This is simple and explainable.

**Saved-search run (BullMQ).**
A repeatable job (daily, `SAVED_SEARCH_CRON`, default 07:00 server time) fans out one job per saved search. Each job runs the search flow, inserts `SearchMatch` rows (unique index swallows repeats), and if `notifyEmail` is on, enqueues one digest email. Retries use exponential backoff.

**Application save (idempotent).**
Validate, check the `Idempotency-Key` in Redis (replay the stored response if present), insert; if the partial unique index throws a duplicate error, return the existing application with 200. The unique index is the final guarantee; the Redis key is the cheap fast path.

**Follow-up reminders (BullMQ).**
Setting `followUpAt` enqueues a delayed job with a deterministic job ID (`reminder-{applicationId}`; BullMQ reserves `:`), so rescheduling replaces it. The worker re-checks the status when it fires and skips if the application is already closed.

**Auth refresh.**
Cookie token is hashed and looked up. Valid: mark revoked, issue a new token in the same family, store `replacedByHash`. Already revoked: revoke the whole family and return 401.

## 7. Security and reliability

- bcrypt for passwords (hashing), SHA-256 for random reset and refresh tokens (hashing of high-entropy secrets), JWT signed (not encrypted) for access tokens. Be ready to explain hashing vs encryption vs encoding.
- Helmet, CORS with an explicit origin allowlist, Zod on every input, `express-mongo-sanitize` style protection against operator injection.
- Redis-backed rate limits: login (per IP + email), register, forgot-password, search (per user). 429 with `Retry-After`.
- No secrets in git; keep `.env.example` current.
- Redis down: search falls back to the DB or providers; rate limiter fails open with a logged warning; the queue-dependent features degrade: email is sent directly without retries, a follow-up saved during the outage gets no reminder, and the worker waits until Redis returns.
- Pino structured logs with a request ID on every line; never log tokens or passwords.

## 8. Stack

Node.js, Express, TypeScript, MongoDB + Mongoose, Redis (ioredis), BullMQ, Zod, JWT, Pino, Nodemailer. Frontend: React (Vite), Redux Toolkit with RTK Query, React Router. Tests: Vitest + Supertest. CI: GitHub Actions running lint, typecheck and tests.

**Mongo:** no multi-document transactions are needed in this design (single-document writes plus unique indexes), so a plain local `mongod` or an Atlas free cluster both work. No replica set required.
**Redis:** Redis inside WSL2 for development (set `maxmemory-policy noeviction`, which BullMQ requires). If deployed, use a hosted Redis and keep it active.
**Email:** Nodemailer over SMTP, configured only by env vars. Dev: Ethereal (no signup, captured inbox with a preview URL). Real delivery: a free SMTP provider such as Brevo (about 300 emails/day free, needs sender verification). Check current free-tier terms when setting up. Switching providers is config-only.

## 9. Milestones (flexible, not day-bound)

> **Order changed:** the frontend is built FIRST against a mock API (MSW) that follows section 5 exactly, in phases F1 to F5 (see CLAUDE.md). The backend milestones below (M0 to M5) come AFTER the frontend is approved, and M6 becomes "replace the mocks with the real API". Each phase stops for the owner's review.

| # | Milestone | Done when |
|---|---|---|
| M0 | Repo, TS, lint, env config, Mongo + Redis connected, `/health`, CI skeleton, `docs/architecture.md` draft | `/health` green locally and in CI |
| M1 | Auth: register, login, refresh rotation + reuse detection, logout, forgot/reset | Full auth flow works against Ethereal |
| M2 | Providers, normalization, dedupe, `/jobs/search`, cursor pagination, Redis cache | Search returns merged, deduped results; second call is a cache hit |
| M3 | Applications: CRUD, status transitions, notes, idempotent create, summary aggregation | Pipeline works end to end via API |
| M4 | Rate limiting, Idempotency-Key, saved searches | Limits return 429; duplicate POST is safe |
| M5 | BullMQ: emails, daily saved-search run, follow-up reminders, retries | A killed worker resumes; failed jobs retry with backoff |
| M6 | Replace mocks with the real API; smoke test + a few logic tests, README, finish architecture.md, resume bullets | CI green, README has run steps |

**Cut order if time runs short:** Swagger polish, then summary aggregation, then saved-search email digests (keep in-app flags), then a second provider. **Never cut:** auth with refresh rotation, dedupe, cache, rate limiting, BullMQ reminders. They are the learning goals and the resume value.

## 10. Config and Docker-readiness

All config comes from env vars, validated by Zod at startup, with no hardcoded hosts. Needed vars: `NODE_ENV`, `PORT`, `MONGODB_URI`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL`, `REFRESH_TTL_DAYS`, `COOKIE_DOMAIN`, `CLIENT_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ADZUNA_MONTHLY_BUDGET`, `SAVED_SEARCH_CRON`, `LOG_LEVEL`. Keep `.env.example` current.

## 11. Suggested structure

```
server/src/
  config/        env validation, mongo, redis, logger
  modules/       auth, users, jobs (providers/, normalize.ts, search.service.ts),
                 savedSearches, applications
  queues/        queue definitions, workers/, schedulers
  middleware/    auth, rateLimit, validate, error, requestId, idempotency
  utils/         cursor.ts, hash.ts, tokens.ts
  app.ts  server.ts  worker.ts   (API and worker run as separate processes)
client/          Vite + React + RTK Query
docs/            spec.md, architecture.md
```

## 12. Tests (small, on purpose)

- Smoke test: register, login, search (providers mocked), save, move status, summary.
- Logic tests: dedupe key and upsert, refresh-token reuse detection, idempotent application create, cursor pagination boundaries, status transition rules.
- Providers are always mocked in tests. Never hit real APIs in CI.

## 13. Open questions

- Which hosted Redis and email provider to use if deploying (decide during backend M0).