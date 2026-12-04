import type { ZodType } from 'zod'

export const SOURCES = ['adzuna', 'remotive', 'arbeitnow'] as const
export type Source = (typeof SOURCES)[number]

export interface ProviderQuery {
  q?: string
  location?: string
}

export interface ProviderJob {
  source: Source
  externalId: string
  url: string
  title: string
  company: string
  location: string
  remote: boolean
  descriptionHtml: string
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string | null
  tags: string[]
  postedAt: Date
}

export interface JobProvider {
  name: Source
  /** Identifies one fetch: two queries with the same scope need only one request. */
  scope(query: ProviderQuery): string
  fetch(query: ProviderQuery): Promise<ProviderJob[]>
}

const TIMEOUT_MS = 8000

export async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'JobTrail' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  // Only the host is reported: some URLs carry API keys.
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).host}`)
  return response.json()
}

/** One malformed listing is skipped; it must not lose the rest of the feed. */
export function validItems<T>(items: unknown[], schema: ZodType<T>): T[] {
  return items.flatMap((item) => {
    const parsed = schema.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}
