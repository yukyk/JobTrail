# JobTrail

A job search and application tracker. Search listings from public job APIs, save the ones worth applying to, move them through a pipeline, and get reminded to follow up.

A portfolio project: it runs locally and is not deployed.

## Features

- Search jobs from Remotive, Arbeitnow and Adzuna, with duplicates merged
- Application pipeline with enforced status changes, notes and follow-up dates
- Saved searches that rerun daily, with optional email when there are new matches
- Follow-up reminder emails
- Email and password accounts with password reset
- Dashboard summarising the pipeline

## Stack

| Part | Tools |
|---|---|
| Client | React, Vite, TypeScript, Redux Toolkit and RTK Query, React Router, Tailwind CSS, react-hook-form, Zod, MSW |
| Server | Node.js, Express, TypeScript, MongoDB (Mongoose), Redis (ioredis), BullMQ, Zod, JWT, Pino, Nodemailer |
| Tests and CI | Vitest, Supertest, React Testing Library, GitHub Actions |

## Run it locally

### You need

- Node.js 24
- MongoDB: a local `mongod` or a free Atlas cluster
- Redis, with `maxmemory-policy noeviction` (BullMQ requires it). On Windows, run it in WSL2.

### 1. Server

```bash
cd server
npm ci
cp .env.example .env
```

Edit `server/.env`:

- `JWT_ACCESS_SECRET`: generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `MONGODB_URI` and `REDIS_URL`: change them if yours differ
- `SMTP_*`: leave `SMTP_HOST` empty in development. Mail then goes to a throwaway [Ethereal](https://ethereal.email) inbox and a preview link is printed in the **worker** log.
- `ADZUNA_APP_ID` and `ADZUNA_APP_KEY`: optional free keys from developer.adzuna.com. Without them there are few or no Indian listings.

Then run the API and the worker in **two terminals**:

```bash
npm run dev          # API on http://localhost:4000
npm run dev:worker   # background jobs: emails, daily searches, reminders
```

Without the worker, queued emails (including password reset) are not sent.

### 2. Client

In a third terminal:

```bash
cd client
npm ci
cp .env.example .env
npm run dev          # http://localhost:5173
```

### Without a backend

Set `VITE_USE_MOCKS=true` in `client/.env`. The app then runs on mock data in the browser. Log in with `demo@jobtrail.dev` / `Demo1234`.

## Checks

Run these in `client/` and in `server/`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Server tests need MongoDB and Redis running. They use databases ending in `_test` and never call the real job APIs.

## Job sources

Listings come from [Remotive](https://remotive.com), [Arbeitnow](https://www.arbeitnow.com) and [Adzuna](https://www.adzuna.in) ("Jobs by Adzuna"). Every job names its source and links to the original listing. Nothing is scraped.

## Known limits

- Search covers only what the sources return. Keywords match the job title and company.
- Remotive delays its listings by 24 hours, and only the first page of Arbeitnow and Adzuna results is fetched.
- A follow-up date means midnight UTC.
- A follow-up saved while Redis is down gets no reminder.
- Registration reveals whether an email is already registered.

## Documentation

- [Specification](docs/spec.md)
- [Architecture and decisions](docs/architecture.md)
