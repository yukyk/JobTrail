# JobTrail: architecture decisions

A running log of non-obvious decisions and why they were made, added per phase (see CLAUDE.md).

## Overview

```
Browser (React, RTK Query)
   |  HTTPS + JSON: access token in memory, refresh token in an httpOnly cookie
   v
API process (Express) ------> MongoDB: users, sessions, jobs, applications, saved searches
   |            \
   |             \---------> Redis: search cache, rate limits, idempotency keys
   |  adds jobs
   v
Redis queues (BullMQ) ------> Worker process ------> SMTP and job APIs, reads and writes MongoDB
```

The API also calls the job APIs, when a search misses the cache.

## Main flows

**Authentication.** Login or register returns a 15-minute access token and sets a refresh cookie. When a request gets 401, the client refreshes once, shares that one attempt between waiting requests, and retries. Each refresh spends the old token. A spent token used again revokes every token in that session family.

**Search.** The API looks for a cached list of job IDs. On a miss it asks each source that has not been fetched recently, converts the results to one shape, merges duplicates into MongoDB, then searches MongoDB and caches the IDs. A failing source is skipped and reported.

**Background jobs.** The API queues email and follow-up reminders. The worker sends them with retries, and once a day reruns every saved search and emails new matches to users who asked.

## Known limits

- Not deployed. Cookie and proxy settings would need review first.
- Search is limited to what the sources return, matches title and company only, and keeps the newest 200 results.
- An access token already issued stays valid for up to 15 minutes after a password reset.
- Rate limits use fixed windows, so a short burst across a boundary can pass.
- A follow-up saved while Redis is down gets no reminder.
- Registration reveals whether an email is already registered.
- No Swagger page; the routes are listed in `spec.md` section 5.
- Server tests crash intermittently on Windows (`0xC0000409`), cause unknown. Failed full runs, 2026-12-06: 4 of 10 as configured, 1 of 10 with BullMQ's native `msgpackr-extract` disabled, 0 of 5 with Vitest's thread pool (stopped early, too few to conclude). No retry hides it.

## Decisions

| # | Decision | Why | Alternative rejected |
|---|---|---|---|
| 1 | Tailwind v4, CSS-first `@theme` in `index.css` (no `tailwind.config.js`) | One file holds every design token as a real CSS variable, matching the "tokens as CSS variables, use only tokens" rule with nothing to keep in sync | Tailwind v3 JS config — would split tokens across a JS object *and* a CSS vars block |
| 2 | Semantic aliases (`--color-bg`, `--color-surface`, `--color-border`, `--color-muted`) layered on top of the reference's raw palette, reusing Tailwind's built-in `zinc` scale instead of redefining it | Components read intent ("muted text") not a specific gray; redefining zinc would just duplicate what Tailwind already ships | A fully custom neutral scale — more tokens to maintain for no visual difference |
| 3 | Accent red (`#ef233c`) reserved for large/decorative use (headings, borders, glows); body and small text stay on zinc-300/white | `#ef233c` on black fails AA contrast at small sizes; this keeps the brand color without quietly breaking the project's own accessibility rule | Using the reference's red everywhere, including small text, to match it pixel-for-pixel |
| 4 | Dark-only theme, but tokens live on `:root` (not hardcoded inline) | CLAUDE.md explicitly skips light mode for this project, but keeping tokens on `:root` means a future `[data-theme="light"]` override wouldn't require touching component code | Hardcoding colors directly in components — cheaper now, expensive if light mode is ever added |
| 5 | The four custom effects (`ShinyCtaButton`, `StarField`, `GridBackground`, `TopBlur`) are isolated components mounted once in `SiteLayout`, not duplicated per page | Single place to own reduced-motion handling and z-index layering; avoids re-mounting expensive decorative DOM on every route | Per-page backgrounds — simpler per file, but duplicates DOM and risks inconsistent behavior across routes |
| 6 | `ShinyCtaButton` is reused (just smaller) for the nav's "Get started" button instead of porting the reference's second, hover-only spinning-overlay button | One shiny-CTA visual language is simpler to maintain and explain than two different animated button implementations for one phase | Porting the reference's nav-specific hover effect verbatim as a second component |
| 7 | `.shiny-cta`'s spinning conic-gradient border degrades via `@supports at-rule(@property)` to a plain solid accent border, no JS feature detection | `@property` is required to animate `--gradient-angle` smoothly; feature-detecting the at-rule directly in CSS is simpler and more reliable than a JS check, and the fallback never looks broken | Assuming universal `@property` support and shipping no fallback |
| 8 | `StarField` pauses via `IntersectionObserver` when scrolled out of view, and is disabled entirely under `prefers-reduced-motion` | The reference's star layers animate forever regardless of visibility — wasteful on battery/GPU for a decorative effect nobody is looking at | Always-on animation, matching the reference exactly |
| 9 | Product name lives in one constant, `src/lib/brand.ts` | CLAUDE.md asks for a single rename point for the product name | Inlining "JobTrail" as a string wherever it appears |
| 10 | Where the reference conflicts with CLAUDE.md's standards (accessibility, honesty of content), the standards win | The reference is a generic template with fake testimonials/pricing/logos and hover-only focus affordances; the product's own rules (no fake data, AA contrast, visible focus) take priority | Reproducing the reference pixel-for-pixel and fixing standards issues later |
| 11 | TypeScript pinned to the latest stable 6.x line, not the newly-released TypeScript 7 native compiler that `create-vite` scaffolded by default | TypeScript 7 is a from-scratch rewrite; `typescript-eslint`'s peer range (`<6.1.0`) doesn't support it yet, and the project values simple, ecosystem-compatible tooling over bleeding-edge versions | Forcing the install with `--legacy-peer-deps` on an incompatible version |
| 12 | `eslint-plugin-react-hooks`'s plugin and two rules (`rules-of-hooks`, `exhaustive-deps`) are registered by hand in `eslint.config.js` instead of spreading its packaged `recommended-latest`/`flat` config | The installed version's packaged config is still in the legacy eslintrc shape (`plugins: ["react-hooks"]` as a string array), which ESLint 10's flat config rejects outright | Downgrading ESLint or the plugin to dodge the bug |
| 13 | Classic `<BrowserRouter><Routes><Route>` JSX in `App.tsx`, not the `createBrowserRouter` data-router API | F1 has no data loading, so loaders/actions buy nothing yet; the JSX form is simpler to read and explain | `createBrowserRouter` — more powerful, more concepts to introduce for no benefit yet |
| 14 | `baseQueryWithReauth`'s single-flight refresh uses one module-level `let refreshPromise` instead of the `async-mutex` package | A single call site needs this; a plain promise variable does the same job with no new dependency, and is easier to explain than a mutex abstraction | `async-mutex`, the other commonly-documented approach for this exact RTK Query pattern |
| 15 | Mock "backend" state (`src/mocks/db.ts`) is persisted to `sessionStorage` under one prefixed key, read only by the mock layer itself | App code only ever calls the HTTP endpoints and reacts to responses — it never reads this key — but without *some* persistence, reloading the tab would wipe the mock session and silent refresh would have nothing to restore, making that feature undemonstrable | Keeping the mock db in a plain in-memory variable — resets on every reload, defeating the point of testing silent refresh |
| 16 | Mock access tokens are opaque strings (`mock:{userId}:{tokenVersion}`), not real JWTs | Signing a real JWT is the backend's job (Phase B1); the client never decodes a token for security decisions either way, so faking real crypto in the browser would be more misleading than an honestly-opaque mock string | Generating a lookalike unsigned JWT to "look real" |
| 17 | `contract.ts`'s Zod schemas never include a verification/reset token field, even though the mock needs to hand one to the UI | The real API will never return these tokens in a response body (they go out over email); adding them to the shared contract would misrepresent what the real backend does | A separate, explicitly mock-only field (`devVerifyToken`/`devResetToken`) typed only in `authApi.ts`'s local response types, not in the shared contract |
| 18 | Register/forgot-password success screens show an on-screen, `VITE_USE_MOCKS`-gated dev link with the token, instead of only `console.info`-logging it | Real email sending requires a Node process (Nodemailer/SMTP can't run in a browser) — that's Phase B1/M1, not F3 — so this is the chosen stand-in for testing the flow now, kept impossible to mistake for a real email | Standing up a minimal real backend early just to send real email through Ethereal |
| 19 | Pipeline board has no drag-and-drop; status changes via a `<select>` restricted to `ALLOWED_TRANSITIONS` | Avoids a DnD dependency entirely for a mock-data phase; the transition map is shared by the UI and the mock handler, so the frontend can never even offer an invalid move | A drag-and-drop library (e.g. `@dnd-kit`) |
| 20 | Saved-search matches are seeded once at creation instead of generated by a real recurring job | The actual daily rerun is a BullMQ repeatable job (Phase B1/M5) and can't run in a browser; seeding a few matches immediately simulates "a run already happened" well enough to demo the UI | Leaving matches permanently empty until there's a real backend |
| 21 | App shell uses a left sidebar (a drawer on mobile) built on the native modal `<dialog>` | Users expect navigation on the left; `<dialog>` gives focus trapping and Esc for free | A right-side sidebar, or a drawer library |
| 22 | The first-use tour is a small custom component driven by `data-tour` attributes | Four steps do not justify a dependency, and the code is easy to explain | `react-joyride` |
| 23 | The Express app is built by `createApp(dependencies)`; only `server.ts` connects to Mongo and Redis | Tests run the real routes with fake pings, with no services needed | Importing connection singletons inside routes |
| 24 | Env files are loaded with Node's `--env-file` flag and validated with Zod | One dependency less, and bad config fails at startup | `dotenv` |
| 25 | Passwords use `bcryptjs`; refresh, verify and reset tokens are random and stored only as SHA-256 | Passwords need a slow hash; 256-bit random tokens do not, and a leaked database yields nothing usable | Native `bcrypt`; storing raw tokens |
| 26 | Refresh rotation creates the new token, then atomically claims the old one; any reuse revokes the family | Two requests can never both spend one token | A read followed by a write |
| 27 | The client refreshes through one function with a shared promise and a Web Lock | Strict mode or two tabs would otherwise look like token theft | A server-side grace period, which weakens reuse detection |
| 28 | Auth tests use a real `jobtrail_test` database, and Zod string types block operator injection | Real index behaviour; `express-mongo-sanitize` does not support Express 5 | `mongodb-memory-server` |
| 29 | One canonical job with a `sources[]` array, keyed by a hash of cleaned title, company and location | The unique index makes dedupe a database guarantee | Checking for duplicates in application code |
| 30 | Search caches a list of job IDs; a `SET NX` marker decides who fetches each provider | Repeat searches are cheap and parallel ones never double-fetch | Calling providers on every search |
| 31 | With Redis down, search reads stored jobs and calls no provider | Without markers the rate limits cannot be protected | Falling through to the providers |
| 32 | Provider HTML is converted to plain text before storage | Nothing untrusted is ever rendered as HTML | Sanitizing at display time |
| 33 | Applications keep a copy of the job title, company, link and location | The record survives the listing, and manual entries work the same way | Joining to the job on every read |
| 34 | A status change writes only if the status is still the one checked, else 409 | Two tabs cannot produce an illegal history | Read, then save blindly |
| 35 | A partial unique index on `{userId, jobId}` makes saving idempotent | The database guarantees it even for simultaneous requests | Checking before inserting |
| 36 | Another user's application returns 404, not 403 | Does not confirm that the record exists | 403 |
| 37 | Keywords must start a word in the title or company name | Matching descriptions returned unrelated jobs, listed by date | A text index over title, company and description |
| 38 | Fixed-window rate limits in Redis that fail open | One counter per window is easy to explain, and a Redis outage does not lock users out | A sliding window; failing closed |
| 39 | `Idempotency-Key` stores a body hash and the response; if Redis is down the check is skipped, so only saved jobs (unique index) stay protected | Retries are safe without a database table | Relying on the client not to retry |
| 40 | A new or changed saved search matches only jobs already stored | Instant, and spends no provider calls; the daily run is M5 | Fetching providers inside the request |
| 41 | Email verification removed; email is used only for password reset (supersedes the verify parts of 17, 18 and 25) | One less step before a user can try the app, and fewer flows to maintain. The cost: someone can register with an address they do not own | Keeping verification but not requiring it at login |
| 42 | Register returns a session, the same as login | Reuses the login path and saves a step | Redirecting to the login page |
| 43 | The reset page sends from the submit handler and holds a ref while the request is in flight | The token works once, so a duplicate request would show a false expired-link error. Effects (which StrictMode runs twice) never send it | Relying only on the disabled button |
| 44 | Background jobs run in a separate worker process | A slow or failing job never blocks a request, and either process can restart alone | Running the workers inside the API |
| 45 | Rescheduling a reminder removes the old job, then adds one with the same ID | BullMQ ignores an add whose ID exists, and one ID per application means at most one reminder | A new ID each time, leaving old jobs behind |
| 46 | The reminder worker re-reads the application and compares the follow-up time before sending | A job can be stale: the application may be closed, deleted or rescheduled | Trusting the data stored in the job |
| 47 | A date-only follow-up that is under a day old is sent at once; older ones are ignored | The date picker means midnight UTC, so choosing today would otherwise do nothing | Skipping every past time |
| 48 | The daily run adds one job per search, with the date in the job ID | One failure retries alone, and a retried fan-out cannot run a search twice in a day | One big job for all searches |
| 49 | If the queue is unavailable, email is sent directly | Password reset keeps working without Redis | Failing the request; dropping the email |
| 50 | Email jobs are deleted once sent, and failed ones after an hour | A reset email holds the raw token, which must not linger in Redis | Keeping job history; queueing only a user ID and creating the token in the worker |
| 51 | BullMQ uses its own Redis connections | Workers must wait through an outage while the API and cache must fail fast | Sharing the cache connection |
| 52 | The client uses the real API by default; mocks are opt-in and still used by client tests and CI | The finished app should run against its backend, while the UI stays testable without one | Removing the mocks |
| 53 | A listener resets both RTK Query caches whenever the session ends | One place covers logout and a failed refresh, so the next user never sees cached data | Resetting at each call site, which is easy to miss |
| 54 | The board and dashboard load applications by following every cursor | Both need every row with its status history | The summary endpoint, which only returns counts; one larger page |
| 55 | A follow-up is compared and shown as a calendar date | It is picked as a date but stored as midnight UTC, so comparing instants marked today as overdue | Comparing timestamps |
| 56 | The last job search is kept in a Redux slice, cleared when the session ends | Returning from a job keeps the results, including pages added by "Load more" | URL parameters, which keep only the filters |
| 57 | `npm run dev` at the root is a small Node script that starts Redis in WSL, the API, the worker and the client | One command on Windows with no root dependencies, and common failures explained | `concurrently`, which only covers the process output; Docker, which the project leaves for later |
| 58 | Section links are router links to `/#section`, and the landing page scrolls to the hash | They work from the login pages without reloading the app | Plain `href="/#section"`, which reloads and restores the session again |
| 59 | Every delete uses one inline confirm component with focus on "Keep" | Consistent, on-theme and safe by default | `window.confirm` |
| 60 | Sharding stays a local experiment: `MONGO_SHARDED=true` makes the job source index non-unique | MongoDB cannot enforce it on a collection sharded by `dedupeKey`; normal running keeps the guarantee | Dropping uniqueness everywhere; sharding the real database |

## Backend layout

The API lives in `server/`. `src/config/` holds env validation, logging and the Mongo and Redis connections, `src/middleware/` the request ID and error handling, and `src/modules/` one folder per feature. `src/queues/` holds the BullMQ queues and job processors. The API (`server.ts`) adds jobs and the worker (`worker.ts`) runs them, as separate processes. All routes are under `/api/v1`.
