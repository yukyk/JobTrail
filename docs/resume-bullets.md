# JobTrail: resume notes

Every claim here is backed by code or a test. Keep it that way, and only use a bullet you can explain.

## Bullets

- Built a full-stack job search and application tracker with React, TypeScript, Express, MongoDB, Redis and BullMQ.
- Implemented authentication with in-memory access tokens, rotating httpOnly refresh cookies and reuse detection that revokes the whole session family.
- Aggregated listings from public job APIs into one format, merged duplicates with a hashed key and unique index, and cached searches in Redis to respect provider limits.
- Moved email, daily saved searches and follow-up reminders into a separate BullMQ worker with retries and exponential backoff.
- Built the frontend first against a mock API sharing one Zod contract, then switched to the real backend through configuration; tests and CI run on GitHub Actions.

## 30-second summary

"JobTrail pulls jobs from public APIs, merges duplicates and lets you track applications through a pipeline. The part I learned most from is reliability: refresh tokens that detect theft, a cache that protects third-party rate limits, idempotent saves backed by a database index, and background jobs that survive a worker restart."

## Be ready to explain

- Hashing, encryption and encoding, and why passwords use bcrypt but reset tokens use SHA-256
- What happens when Redis goes down (`docs/spec.md` section 7)
- Why a retried request cannot create a duplicate application
- What you would change before deploying it for real users
