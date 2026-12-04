import type { Application } from '../api/contract'
import type { ApplicationStatus } from './applicationStatus'

const DAY = 86400000

const STAGES = ['applied', 'assessment', 'interview', 'offer'] as const

export function isClosed(status: ApplicationStatus) {
  return status === 'rejected' || status === 'withdrawn'
}

/** How far an application ever got: -1 if never applied, otherwise an index into STAGES. */
function furthestStage(history: Application['statusHistory']) {
  return Math.max(-1, ...history.map((h) => (STAGES as readonly string[]).indexOf(h.to)))
}

/** Counts per stage; skipping a stage still counts as having passed it. */
export function funnel(apps: Application[]) {
  return STAGES.map((stage, i) => ({
    stage,
    count: apps.filter((a) => furthestStage(a.statusHistory) >= i).length,
  }))
}

function snapshot(apps: Application[], at: number) {
  const histories = apps
    .map((a) => a.statusHistory.filter((h) => Date.parse(h.at) <= at))
    .filter((history) => history.length > 0)
  const current = histories.map((history) => history[history.length - 1].to)
  const applied = histories.filter((h) => furthestStage(h) >= 0).length
  const interviewed = histories.filter(
    (h) => furthestStage(h) >= STAGES.indexOf('interview'),
  ).length
  return {
    tracked: histories.length,
    active: current.filter((s) => !isClosed(s)).length,
    interviewRate: applied ? Math.round((interviewed / applied) * 100) : 0,
    offers: current.filter((s) => s === 'offer').length,
  }
}

/** Headline numbers, each with its change over the last 30 days. */
export function kpis(apps: Application[], now = Date.now()) {
  const current = snapshot(apps, now)
  const previous = snapshot(apps, now - 30 * DAY)
  return [
    {
      label: 'Jobs tracked',
      value: current.tracked,
      delta: current.tracked - previous.tracked,
      unit: '',
    },
    { label: 'Active', value: current.active, delta: current.active - previous.active, unit: '' },
    {
      label: 'Interview rate',
      value: current.interviewRate,
      delta: current.interviewRate - previous.interviewRate,
      unit: '%',
    },
    { label: 'Offers', value: current.offers, delta: current.offers - previous.offers, unit: '' },
  ]
}

/** Applications sent in each of the last `weeks` 7-day windows, oldest first. */
export function weeklyApplied(apps: Application[], now = Date.now(), weeks = 10) {
  return Array.from({ length: weeks }, (_, i) => {
    const end = now - (weeks - 1 - i) * 7 * DAY
    const start = end - 7 * DAY
    return {
      week: new Date(start + DAY).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      applied: apps.filter((a) => {
        const at = a.appliedAt ? Date.parse(a.appliedAt) : NaN
        return at > start && at <= end
      }).length,
    }
  })
}

export function upcomingFollowUps(apps: Application[], limit = 5) {
  return apps
    .filter((a) => a.followUpAt && !isClosed(a.status))
    .sort((a, b) => a.followUpAt!.localeCompare(b.followUpAt!))
    .slice(0, limit)
}

export function recentActivity(apps: Application[], limit = 6) {
  return apps
    .flatMap((a) => [
      ...a.statusHistory.map((h) => ({
        applicationId: a.id,
        company: a.company,
        text: h.from ? `Moved to ${h.to}` : 'Saved to pipeline',
        at: h.at,
      })),
      ...a.notes.map((n) => ({
        applicationId: a.id,
        company: a.company,
        text: `Note: ${n.text}`,
        at: n.at,
      })),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)
}
