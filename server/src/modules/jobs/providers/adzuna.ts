import { z } from 'zod'
import type { Cache } from '../../../config/cache.js'
import { fetchJson, validItems, type JobProvider, type ProviderJob } from './types.js'

const feedSchema = z.object({ results: z.array(z.unknown()) })

const itemSchema = z.object({
  id: z.coerce.string(),
  redirect_url: z.url(),
  title: z.string().min(1),
  company: z.object({ display_name: z.string().min(1) }),
  location: z.object({ display_name: z.string().default('India') }),
  description: z.string().default(''),
  salary_min: z.number().optional(),
  salary_max: z.number().optional(),
  category: z.object({ label: z.string() }).optional(),
  created: z.iso.datetime(),
})

export function parseAdzuna(body: unknown): ProviderJob[] {
  return validItems(feedSchema.parse(body).results, itemSchema).map((item) => ({
    source: 'adzuna',
    externalId: item.id,
    url: item.redirect_url,
    title: item.title.trim(),
    company: item.company.display_name.trim(),
    location: item.location.display_name,
    remote: /\bremote\b/i.test(`${item.title} ${item.location.display_name}`),
    descriptionHtml: item.description,
    salaryMin: item.salary_min ?? null,
    salaryMax: item.salary_max ?? null,
    // The India endpoint reports rupees.
    salaryCurrency: item.salary_min || item.salary_max ? 'INR' : null,
    tags: item.category ? [item.category.label] : [],
    postedAt: new Date(item.created),
  }))
}

interface AdzunaConfig {
  appId: string
  appKey: string
  monthlyBudget: number
}

export function adzuna(config: AdzunaConfig, cache: Cache): JobProvider {
  return {
    name: 'adzuna',
    scope: ({ q = '', location = '' }) => `adzuna:${q.toLowerCase()}:${location.toLowerCase()}`,
    async fetch({ q, location }) {
      const month = new Date().toISOString().slice(0, 7)
      const used = await cache.increment(`jobs:adzuna:calls:${month}`, 40 * 86_400)
      if (used > config.monthlyBudget) throw new Error('Adzuna monthly budget used up')

      const url = new URL('https://api.adzuna.com/v1/api/jobs/in/search/1')
      url.search = new URLSearchParams({
        app_id: config.appId,
        app_key: config.appKey,
        results_per_page: '50',
        ...(q && { what: q }),
        ...(location && { where: location }),
      }).toString()
      return parseAdzuna(await fetchJson(url.toString()))
    },
  }
}
