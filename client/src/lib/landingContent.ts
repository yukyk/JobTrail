/**
 * Honest landing-page copy, kept separate from markup so it's easy to audit against
 * docs/spec.md and to see at a glance that nothing here is invented (no fake metrics,
 * logos, quotes, or prices — see CLAUDE.md).
 */

export const JOB_SOURCES = [
  {
    name: 'Adzuna',
    coverage: 'India and global listings, via their public search API.',
    url: 'https://www.adzuna.in/',
    linkLabel: 'Jobs by Adzuna',
  },
  {
    name: 'Remotive',
    coverage: 'Remote roles worldwide. Listings may run up to 24h behind by their terms.',
    url: 'https://remotive.com/',
    linkLabel: 'Powered by Remotive',
  },
  {
    name: 'Arbeitnow',
    coverage: 'Europe and remote, tech-heavy.',
    url: 'https://www.arbeitnow.com/',
    linkLabel: 'Listings via Arbeitnow',
  },
] as const

/**
 * Order matters: on a 6-column grid, a 4+2 row followed by a 2+4 row offsets the
 * vertical seam between rows — like staggered brick courses, or interlocking puzzle
 * pieces — instead of one long shared gridline straight down the page.
 */
export const FEATURES = [
  {
    title: 'Aggregated & deduped search',
    description:
      'JobTrail queries every source in parallel and merges matching postings into one canonical job, so the same listing from two boards never shows up twice.',
    size: 'wide',
  },
  {
    title: 'Saved search alerts',
    description: 'Save a search once; it reruns daily and flags new matches for you.',
    size: 'narrow',
  },
  {
    title: 'Follow-up reminders',
    description: 'Set a follow-up date on any application and get a reminder when it comes due.',
    size: 'narrow',
  },
  {
    title: 'Application pipeline',
    description:
      'Move every application through saved, applied, assessment, interview, and offer — with a full status history.',
    size: 'wide',
  },
] as const

/**
 * True architectural facts about how JobTrail is built, not usage/social-proof claims —
 * this is what replaces the reference's fabricated customer testimonial.
 */
export const ENGINEERING_HIGHLIGHTS = [
  {
    title: 'Multi-source aggregation',
    description: 'Adzuna, Remotive, and Arbeitnow queried in parallel, each isolated by a timeout.',
  },
  {
    title: 'Dedupe by design',
    description:
      'A unique dedupeKey on title, company, and location makes duplicate postings a database constraint, not an app-level check.',
  },
  {
    title: 'Idempotent & retry-safe',
    description:
      'Saving the same job twice is a no-op; a repeated application create returns the existing one instead of erroring.',
  },
] as const

export const HOW_IT_WORKS_STEPS = [
  {
    title: 'Search across sources',
    description: 'One search queries Adzuna, Remotive, and Arbeitnow, and merges the results.',
  },
  {
    title: 'Save to your pipeline',
    description: 'Save any listing, or add one manually from a pasted link.',
  },
  {
    title: 'Track status to offer',
    description: 'Move each application through saved, applied, assessment, interview, and offer.',
  },
  {
    title: 'Get alerts & reminders',
    description: 'Saved searches check daily for new matches; reminders nudge you to follow up.',
  },
] as const

export const FAQS = [
  {
    question: 'Is JobTrail free?',
    answer: 'Yes. It’s an open-source portfolio project, not a commercial product.',
  },
  {
    question: 'Where do the job listings come from?',
    answer:
      'Adzuna, Remotive, and Arbeitnow, aggregated and de-duplicated. Every listing links back to its original source, as their terms require.',
  },
  {
    question: 'Can I track a job from somewhere else?',
    answer: 'Yes — paste the URL and a few details to add it to your pipeline manually.',
  },
  {
    question: 'Why not LinkedIn or Naukri?',
    answer:
      'Their terms don’t allow this kind of aggregation, so JobTrail only pulls from sources that permit it.',
  },
  {
    question: 'What happens to my data?',
    answer: 'Your searches, saved jobs, and notes are private to your account.',
  },
] as const
