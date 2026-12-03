import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ExternalLink } from 'lucide-react'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { useCreateApplicationMutation, useLazySearchJobsQuery } from '../api/appApi'
import type { Job } from '../api/contract'

const SOURCES = ['adzuna', 'remotive', 'arbeitnow']

const searchFormSchema = z.object({
  q: z.string().optional(),
  location: z.string().optional(),
  remote: z.boolean().optional(),
  sources: z.array(z.string()).optional(),
})
type SearchFormValues = z.infer<typeof searchFormSchema>

export function JobSearchPage() {
  const { register, handleSubmit } = useForm<SearchFormValues>({ resolver: zodResolver(searchFormSchema) })
  const [triggerSearch, { isLoading, isError }] = useLazySearchJobsQuery()
  const [createApplication, { isLoading: isSaving }] = useCreateApplicationMutation()

  const [results, setResults] = useState<Job[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)
  const [savedJobIds, setSavedJobIds] = useState<string[]>([])
  const [lastValues, setLastValues] = useState<SearchFormValues>({})

  const runSearch = async (values: SearchFormValues, cursor?: string) => {
    const result = await triggerSearch({ ...values, cursor })
      .unwrap()
      .catch(() => null)
    if (!result) return
    setResults((prev) => (cursor ? [...prev, ...result.data] : result.data))
    setNextCursor(result.nextCursor)
  }

  const onSubmit = (values: SearchFormValues) => {
    setSearched(true)
    setLastValues(values)
    runSearch(values)
  }

  const onSave = async (job: Job) => {
    const saved = await createApplication({ jobId: job.id })
      .unwrap()
      .catch(() => null)
    if (saved) setSavedJobIds((prev) => [...prev, job.id])
  }

  return (
    <div>
      <h1 className="font-display mb-6 text-2xl font-semibold">Job search</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="mb-8 grid gap-4 sm:grid-cols-2" noValidate>
        <TextField label="Keywords" id="q" {...register('q')} />
        <TextField label="Location" id="location" {...register('location')} />
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" {...register('remote')} /> Remote only
        </label>
        <div className="flex items-center gap-4">
          {SOURCES.map((source) => (
            <label key={source} className="flex items-center gap-2 text-sm text-zinc-300 capitalize">
              <input type="checkbox" value={source} {...register('sources')} /> {source}
            </label>
          ))}
        </div>
        <Button type="submit" isLoading={isLoading} fullWidth={false} className="sm:col-span-2">
          Search
        </Button>
      </form>

      {isError && <p className="text-accent-text">Search failed. Please try again.</p>}
      {searched && !isLoading && results.length === 0 && (
        <p className="text-muted">No jobs matched your search.</p>
      )}

      <div className="space-y-4">
        {results.map((job) => (
          <div key={job.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Link
                  to={`/app/jobs/${job.id}`}
                  className="font-display text-lg font-semibold hover:text-accent"
                >
                  {job.title}
                </Link>
                <p className="text-sm text-muted">
                  {job.company} · {job.location}
                </p>
              </div>
              <Button
                variant="secondary"
                fullWidth={false}
                disabled={savedJobIds.includes(job.id)}
                isLoading={isSaving}
                onClick={() => onSave(job)}
              >
                {savedJobIds.includes(job.id) ? 'Saved' : 'Save to pipeline'}
              </Button>
            </div>
            <a
              href={job.sources[0]?.url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs text-accent-text hover:underline"
            >
              View on {job.sources[0]?.source}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ))}
      </div>

      {nextCursor && (
        <Button
          variant="secondary"
          fullWidth={false}
          isLoading={isLoading}
          className="mt-6"
          onClick={() => runSearch(lastValues, nextCursor)}
        >
          Load more
        </Button>
      )}
    </div>
  )
}
