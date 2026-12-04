import type { ApplicationStatus } from '../lib/applicationStatus'

export const DEMO_USER_ID = 'demo-user'

// [title, company, location, path of [status, days ago], follow-up in days from now, note]
type Row = [string, string, string, [ApplicationStatus, number][], number | null, string | null]

const ROWS: Row[] = [
  [
    'Frontend Engineer',
    'Nimbus Labs',
    'Bengaluru, India',
    [
      ['saved', 66],
      ['applied', 63],
      ['assessment', 52],
      ['interview', 40],
      ['offer', 8],
    ],
    3,
    'Offer received, reply needed.',
  ],
  [
    'Backend Engineer',
    'Riverline',
    'Remote',
    [
      ['saved', 58],
      ['applied', 55],
      ['interview', 20],
    ],
    2,
    'Prepare system design round.',
  ],
  [
    'Full Stack Developer',
    'Arbeiten GmbH',
    'Berlin, Germany',
    [
      ['saved', 50],
      ['applied', 48],
      ['rejected', 33],
    ],
    null,
    null,
  ],
  [
    'React Developer',
    'PixelForge',
    'Remote',
    [
      ['saved', 45],
      ['applied', 41],
      ['assessment', 30],
      ['interview', 12],
    ],
    -1,
    'Send thank-you email.',
  ],
  [
    'Node.js Engineer',
    'DataWeave',
    'Mumbai, India',
    [
      ['saved', 38],
      ['applied', 34],
      ['assessment', 15],
    ],
    5,
    'Take-home test submitted.',
  ],
  [
    'DevOps Engineer',
    'CloudNine',
    'Remote',
    [
      ['saved', 36],
      ['withdrawn', 29],
    ],
    null,
    null,
  ],
  [
    'QA Engineer',
    'Brightpath',
    'Pune, India',
    [
      ['saved', 62],
      ['applied', 60],
      ['rejected', 44],
    ],
    null,
    null,
  ],
  [
    'UI Developer',
    'Mosaic Works',
    'Delhi, India',
    [
      ['saved', 28],
      ['applied', 26],
    ],
    -3,
    'No reply yet.',
  ],
  [
    'API Developer',
    'Harbor Systems',
    'Remote',
    [
      ['saved', 24],
      ['applied', 19],
    ],
    6,
    null,
  ],
  [
    'Software Developer',
    'Fernlight',
    'Hyderabad, India',
    [
      ['saved', 17],
      ['applied', 13],
      ['interview', 4],
    ],
    4,
    'Technical round with the team lead.',
  ],
  [
    'Web Developer',
    'Orbit Studio',
    'Remote',
    [
      ['saved', 14],
      ['applied', 9],
    ],
    8,
    null,
  ],
  [
    'Graduate Engineer',
    'Summit Analytics',
    'Chennai, India',
    [
      ['saved', 10],
      ['applied', 5],
    ],
    null,
    null,
  ],
  [
    'TypeScript Developer',
    'Copperfield',
    'Remote',
    [['saved', 6]],
    null,
    'Tailor the resume first.',
  ],
  ['Associate Engineer', 'Redwood Digital', 'Bengaluru, India', [['saved', 2]], null, null],
]

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 86400000).toISOString()
}

export function seedDemoApplications() {
  return ROWS.map(([title, company, location, path, followUp, note], i) => {
    const statusHistory = path.map(([to, ago], step) => ({
      from: step === 0 ? null : path[step - 1][0],
      to,
      at: daysFromNow(-ago),
    }))
    const last = statusHistory[statusHistory.length - 1]
    return {
      id: `demo-app-${i}`,
      userId: DEMO_USER_ID,
      jobId: null,
      title,
      company,
      location,
      url: `https://example.com/jobs/demo-${i}`,
      status: last.to,
      appliedAt: statusHistory.find((h) => h.to === 'applied')?.at ?? null,
      followUpAt: followUp === null ? null : daysFromNow(followUp),
      notes: note ? [{ text: note, at: last.at }] : [],
      statusHistory,
      updatedAt: last.at,
    }
  })
}

export function seedDemoMatches(jobs: { id: string; title: string }[]) {
  return seedDemoSavedSearches().flatMap((search) =>
    jobs
      .filter((job) => job.title.includes(search.query))
      .slice(0, 3)
      .map((job, i) => ({
        id: `${search.id}-match-${i}`,
        savedSearchId: search.id,
        userId: DEMO_USER_ID,
        jobId: job.id,
        seen: i > 0,
        createdAt: daysFromNow(-1),
      })),
  )
}

export function seedDemoSavedSearches() {
  return [
    ['demo-search-1', 'React roles', 'React'],
    ['demo-search-2', 'Backend remote', 'Backend'],
  ].map(([id, name, query]) => ({
    id,
    userId: DEMO_USER_ID,
    name,
    query,
    location: '',
    remoteOnly: false,
    sources: [],
    notifyEmail: false,
    lastRunAt: daysFromNow(-1),
  }))
}
