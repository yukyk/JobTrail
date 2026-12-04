export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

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
