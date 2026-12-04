import { z } from 'zod'
import { fetchJson, validItems, type JobProvider, type ProviderJob } from './types.js'

const feedSchema = z.object({ jobs: z.array(z.unknown()) })

const itemSchema = z.object({
  id: z.number(),
  url: z.url(),
  title: z.string().min(1),
  company_name: z.string().min(1),
  candidate_required_location: z.string().default(''),
  description: z.string().default(''),
  tags: z.array(z.string()).default([]),
  publication_date: z.string(),
})

export function parseRemotive(body: unknown): ProviderJob[] {
  return validItems(feedSchema.parse(body).jobs, itemSchema).map((item) => ({
    source: 'remotive',
    externalId: String(item.id),
    url: item.url,
    title: item.title.trim(),
    company: item.company_name.trim(),
    location: item.candidate_required_location || 'Remote',
    remote: true,
    descriptionHtml: item.description,
    // Their salary is free text ("$20k -$35k"); guessing numbers from it would mislead.
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    tags: item.tags.slice(0, 10),
    // The feed's timestamps carry no zone; they are UTC.
    postedAt: new Date(`${item.publication_date}Z`),
  }))
}

export const remotive: JobProvider = {
  name: 'remotive',
  scope: () => 'remotive',
  fetch: async () => parseRemotive(await fetchJson('https://remotive.com/api/remote-jobs')),
}
