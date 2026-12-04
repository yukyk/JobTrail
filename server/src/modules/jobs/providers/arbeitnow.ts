import { z } from 'zod'
import { fetchJson, validItems, type JobProvider, type ProviderJob } from './types.js'

const feedSchema = z.object({ data: z.array(z.unknown()) })

const itemSchema = z.object({
  slug: z.string().min(1),
  url: z.url(),
  title: z.string().min(1),
  company_name: z.string().min(1),
  location: z.string().default(''),
  remote: z.boolean().default(false),
  description: z.string().default(''),
  tags: z.array(z.string()).default([]),
  created_at: z.number(),
})

export function parseArbeitnow(body: unknown): ProviderJob[] {
  return validItems(feedSchema.parse(body).data, itemSchema).map((item) => ({
    source: 'arbeitnow',
    externalId: item.slug,
    url: item.url,
    title: item.title.trim(),
    company: item.company_name.trim(),
    location: item.location || (item.remote ? 'Remote' : 'Not listed'),
    remote: item.remote,
    descriptionHtml: item.description,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    tags: item.tags.slice(0, 10),
    postedAt: new Date(item.created_at * 1000),
  }))
}

export const arbeitnow: JobProvider = {
  name: 'arbeitnow',
  scope: () => 'arbeitnow',
  fetch: async () =>
    parseArbeitnow(await fetchJson('https://www.arbeitnow.com/api/job-board-api?page=1')),
}
