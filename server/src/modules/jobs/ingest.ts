import { Job } from './job.model.js'
import { dedupeKey, toPlainText } from './normalize.js'
import type { ProviderJob } from './providers/types.js'

/** Duplicate-key errors mean the listing is already stored, which is the goal. */
function ignoreDuplicates(error: unknown) {
  const failures = (error as { writeErrors?: { code?: number; err?: { code?: number } }[] })
    .writeErrors
  const list = failures ? [failures].flat() : []
  if (list.length === 0 || list.some((f) => (f.code ?? f.err?.code) !== 11000)) throw error
}

export async function upsertJobs(listings: ProviderJob[]) {
  if (listings.length === 0) return
  const fetchedAt = new Date()
  const jobs = listings.map(({ source, externalId, url, descriptionHtml, ...job }) => ({
    key: dedupeKey(job.title, job.company, job.location),
    listing: { source, externalId, url },
    fields: { ...job, description: toPlainText(descriptionHtml), fetchedAt },
  }))

  // First pass creates any job not yet known.
  await Job.bulkWrite(
    jobs.map(({ key, listing, fields }) => ({
      updateOne: {
        filter: { dedupeKey: key },
        update: { $setOnInsert: { ...fields, dedupeKey: key, sources: [listing] } },
        upsert: true,
      },
    })),
    { ordered: false },
  ).catch(ignoreDuplicates)

  // Second pass records another board carrying a job that already existed.
  await Job.bulkWrite(
    jobs.map(({ key, listing }) => ({
      updateOne: {
        filter: {
          dedupeKey: key,
          sources: { $not: { $elemMatch: { source: listing.source, externalId: listing.externalId } } },
        },
        update: { $push: { sources: listing } },
      },
    })),
    { ordered: false },
  ).catch(ignoreDuplicates)
}
