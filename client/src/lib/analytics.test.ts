import { expect, test } from 'vitest'
import type { Application } from '../api/contract'
import { funnel, kpis, weeklyApplied } from './analytics'
import type { ApplicationStatus } from './applicationStatus'

const NOW = Date.parse('2026-06-30T12:00:00Z')
const daysAgo = (days: number) => new Date(NOW - days * 86400000).toISOString()

function application(...path: [ApplicationStatus, number][]): Application {
  const statusHistory = path.map(([to, ago], i) => ({
    from: i === 0 ? null : path[i - 1][0],
    to,
    at: daysAgo(ago),
  }))
  return {
    id: crypto.randomUUID(),
    jobId: null,
    title: 'Engineer',
    company: 'Sample Co',
    url: null,
    location: null,
    status: path[path.length - 1][0],
    appliedAt: statusHistory.find((h) => h.to === 'applied')?.at ?? null,
    followUpAt: null,
    notes: [],
    statusHistory,
    updatedAt: statusHistory[statusHistory.length - 1].at,
  }
}

test('funnel counts a skipped stage as passed', () => {
  const apps = [application(['saved', 20], ['applied', 18], ['interview', 5])]
  expect(funnel(apps).map((s) => s.count)).toEqual([1, 1, 1, 0])
})

test('kpis compare now with 30 days ago', () => {
  const apps = [
    application(['saved', 60], ['applied', 50], ['interview', 40], ['offer', 10]),
    application(['saved', 5]),
  ]
  const byLabel = Object.fromEntries(kpis(apps, NOW).map((k) => [k.label, k]))
  expect(byLabel['Jobs tracked']).toMatchObject({ value: 2, delta: 1 })
  expect(byLabel['Offers']).toMatchObject({ value: 1, delta: 1 })
  expect(byLabel['Interview rate']).toMatchObject({ value: 100, delta: 0 })
})

test('weeklyApplied puts each application in one 7-day bucket', () => {
  const apps = [0, 7, 69, 70].map((ago) => application(['applied', ago]))
  const counts = weeklyApplied(apps, NOW).map((w) => w.applied)
  expect(counts).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 1, 1])
})
