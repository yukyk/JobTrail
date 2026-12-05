export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/** A follow-up is a calendar date stored as midnight UTC, so it is read back in UTC. */
export const formatFollowUp = (
  iso: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
) => new Date(iso).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' })

/** True once the follow-up day is before today on the user's own calendar. */
export function isOverdue(followUpAt: string, now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return followUpAt.slice(0, 10) < `${now.getFullYear()}-${month}-${day}`
}

export const daysSince = (iso: string) =>
  Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86400000))

export function postedAgo(iso: string) {
  const days = daysSince(iso)
  return days === 0 ? 'Posted today' : `Posted ${days}d ago`
}

export function formatSalary(min: number | null, max: number | null, currency: string | null) {
  const format = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency ?? 'USD',
    notation: 'compact',
    maximumFractionDigits: 0,
  })
  const parts = [min, max].filter((n) => n !== null).map((n) => format.format(n))
  return parts.length ? parts.join(' – ') : null
}
