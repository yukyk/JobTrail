# JobTrail: project context

Job search and application tracker. Portfolio/resume project, not production software.
Keep scope small and FINISHED. The owner is a fresher who must understand and explain everything built.
Read `docs/spec.md` before any non-trivial change (data models, API routes, flows). The product name lives in one constant so it is easy to rename.

## Build order (IMPORTANT)
Work in phases. Finish ONE phase, run checks, commit, then STOP and wait for the owner's go-ahead. Never start the next phase on your own. Never run long unattended multi-phase builds.

Frontend first, against a mock API. Backend second. The mock API follows the contract in `docs/spec.md` section 5 exactly, so swapping to the real backend later is a config change.

| Phase | Scope | Gate |
|---|---|---|
| F1 | Scaffold `client/`, design tokens, nav, HERO section, footer | Owner reviews the hero in the browser |
| F2 | Rest of the landing page, responsive + accessibility pass | Owner approves the landing page |
| F3 | Auth UI + client auth plumbing against mocks: register, verify email, login, forgot/reset, guards, silent refresh | Owner approves |
| F4 | App screens on mocks: dashboard, job search, job detail, pipeline board, application detail, saved searches, settings | Owner approves |
| F5 | Frontend polish: error/empty/loading states, a few tests, lint, CI | CI green |
| B1+ | Backend in `server/` following spec milestones M0 to M5, then replace mocks with the real API | Per milestone |

## Stack
Frontend: React + Vite + TypeScript, Redux Toolkit + RTK Query, React Router, Tailwind CSS with accessible Radix-based primitives (shadcn/ui style), react-hook-form + Zod, lucide-react icons, MSW for the mock API, Vitest + React Testing Library.
Backend (later): Node.js, Express, TypeScript, MongoDB (Mongoose), Redis (ioredis), BullMQ, Zod, JWT, Pino, Nodemailer.
Runs directly on localhost (Windows + WSL2 for Redis later). NO Docker for now, but keep all config in env vars so Docker can be added later. Frontend config: `VITE_API_URL`, `VITE_USE_MOCKS`.

## Frontend standards (non-negotiable)
Auth and security:
- The access token (JWT) lives ONLY in memory (Redux state). Never localStorage, sessionStorage, or any persisted store.
- The refresh token is an httpOnly cookie set by the server. The client never reads it. All API calls use `credentials: 'include'`.
- On app load, call `POST /auth/refresh` to restore the session. Show a skeleton/splash meanwhile, never flash the login page.
- RTK Query `baseQueryWithReauth`: on 401, do ONE single-flight refresh (concurrent requests wait on the same promise), retry once, and on failure log out and redirect to login with a return-to path.
- `ProtectedRoute` and `PublicOnlyRoute` guards. The server is the authority; the client never makes security decisions by decoding the JWT.
- Never use `dangerouslySetInnerHTML` with raw job descriptions. Provider descriptions can contain HTML: sanitize with DOMPurify or render as plain text.
- No secrets in the frontend. Forgot-password UI must not reveal whether an email exists.
- Use the standard error shape `{ error: { code, message, details, requestId } }` everywhere and map `VALIDATION_ERROR` details to form fields.

Quality:
- Every form: react-hook-form + Zod, labels, inline errors, disabled submit while pending.
- Every async view has loading (skeleton), empty, and error states.
- Accessibility: semantic HTML, visible focus, keyboard navigation, AA contrast, `prefers-reduced-motion` respected, labelled icon buttons.
- Mobile-first and responsive. Route-level code splitting. Fonts self-hosted (Fontsource), no layout shift.
- Show the source name and a link back to the original listing on every job (provider terms require attribution).
- No fake data presented as real: no invented testimonials, user counts, or company logos. Sample data in previews is clearly sample.

Mock API rules:
- MSW handlers live in `client/src/mocks/`, mirror the spec routes, error shape, and cursor pagination exactly, and are enabled only when `VITE_USE_MOCKS=true`.
- Zod schemas for request/response in `client/src/api/contract.ts` are the single contract. Handlers and RTK Query endpoints both use them.
- A browser cannot set httpOnly cookies from MSW. Simulate the refresh session with a flag inside the mock layer ONLY. App code must never depend on it.

## Design rules
- The visual baseline for the WHOLE product (landing, auth, app screens) is `docs/design-reference.html` (red noir style). Keep its theme everywhere. This file overrides any generic design guidance below.
- Convert it into the real stack (Vite + Tailwind build, self-hosted fonts, local icons). Do not use the Tailwind CDN or the Iconify CDN in the app.
- Replace its placeholder content with real JobTrail content (real providers, honest features). No fake testimonial, fake logos, or invented pricing.
- Define design tokens (colors, type scale, spacing, radius, shadows) as CSS variables once, and use only tokens.

## Working rules
- Use Plan mode for any non-trivial change. Show the plan first and wait for approval.
- Explain each architectural decision briefly when you make it (what, why, alternative rejected). Append it to the Decisions table in `docs/architecture.md`.
- Prefer simple, readable code over clever code. Small files, clear names, no unused abstractions.
- After finishing a phase, give me 3 interview-style questions about it, then STOP.
- Before saying a phase is done: run lint, typecheck, and build; fix what fails.
- Commit once per phase with a clear message. Never commit `.env` files. Keep `.env.example` updated.

## Priorities
- Core flows work end to end.
- Basic security as listed above. Honest, explainable code over feature count.

## Skip
- Exhaustive tests, load testing, i18n, light mode, advanced hardening.

## Keep (cheap, protects the demo)
- A smoke test of the main flow and a few tests on the tricky logic (auth refresh, pagination, status transitions).
- Consistent error handling and error format.

## Token habits
- Reference exact files; do not read the whole repo.
- Keep answers short. Run /clear between unrelated tasks.