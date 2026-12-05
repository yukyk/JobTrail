import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { MapPin, Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '../components/forms/Button'
import { JobCard } from '../components/jobs/JobCard'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'
import { useLazySearchJobsQuery } from '../api/appApi'
import { getErrorMessage } from '../api/errors'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { pageReceived } from '../features/jobSearch/jobSearchSlice'

const SOURCES = ['adzuna', 'remotive', 'arbeitnow']

const searchFormSchema = z.object({
  q: z.string().optional(),
  location: z.string().optional(),
  remote: z.boolean().optional(),
  sources: z.array(z.string()).optional(),
})
type SearchFormValues = z.infer<typeof searchFormSchema>

/** An unticked box means "no filter", not "exclude". */
const toParams = (values: SearchFormValues) => ({
  q: values.q || undefined,
  location: values.location || undefined,
  remote: values.remote || undefined,
  sources: values.sources?.length ? values.sources : undefined,
})

const inputClass = 'w-full bg-transparent py-2.5 text-sm text-white placeholder:text-zinc-500'
const fieldClass = 'flex flex-1 items-center gap-2 rounded-lg border border-border bg-white/5 px-3'

export function JobSearchPage() {
  const dispatch = useAppDispatch()
  const { filters, results, nextCursor, partial, loaded } = useAppSelector((s) => s.jobSearch)
  const { register, handleSubmit } = useForm<SearchFormValues>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: filters,
  })
  const [triggerSearch, { isFetching, isError, error }] = useLazySearchJobsQuery()
  const [showFilters, setShowFilters] = useState(false)
  // A response that arrives after leaving is dropped: the user may have logged out.
  const mounted = useRef(false)

  const runSearch = async (values: SearchFormValues, cursor?: string) => {
    const result = await triggerSearch({ ...toParams(values), cursor })
      .unwrap()
      .catch(() => null)
    if (!result || !mounted.current) return
    dispatch(
      pageReceived({
        filters: values,
        data: result.data,
        nextCursor: result.nextCursor,
        partial: result.partial ?? false,
        append: Boolean(cursor),
      }),
    )
  }

  // Show the latest jobs straight away instead of an empty page, unless a search is kept.
  useEffect(() => {
    mounted.current = true
    if (!loaded) runSearch(filters)
    return () => {
      mounted.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div>
      <PageHeader
        title="Job search"
        subtitle="Search listings and save the ones worth applying to."
      />

      <form onSubmit={handleSubmit((values) => runSearch(values))} noValidate>
        <div
          data-tour="search"
          className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 sm:flex-row"
        >
          <label className={fieldClass}>
            <Search className="h-4 w-4 text-muted" aria-hidden="true" />
            <span className="sr-only">Keywords</span>
            <input className={inputClass} placeholder="Job title or company" {...register('q')} />
          </label>
          <label className={fieldClass}>
            <MapPin className="h-4 w-4 text-muted" aria-hidden="true" />
            <span className="sr-only">Location</span>
            <input className={inputClass} placeholder="Location" {...register('location')} />
          </label>
          <Button type="submit" isLoading={isFetching} fullWidth={false}>
            Search
          </Button>
        </div>

        <div className="mt-6 grid items-start gap-4 lg:grid-cols-[14rem_1fr]">
          <div>
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              aria-expanded={showFilters}
              className="inline-flex items-center gap-2 text-sm text-zinc-300 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
            </button>
            <div
              className={`mt-3 space-y-5 rounded-xl border border-border bg-surface p-4 lg:mt-0 lg:block ${
                showFilters ? '' : 'hidden'
              }`}
            >
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" className="accent-accent" {...register('remote')} /> Remote
                only
              </label>
              <fieldset>
                <legend className="mb-2 text-xs font-semibold text-muted uppercase">Sources</legend>
                <div className="flex flex-wrap gap-2">
                  {SOURCES.map((source) => (
                    <label
                      key={source}
                      className="cursor-pointer rounded-full border border-border px-3 py-1 text-xs text-zinc-300 capitalize has-checked:border-accent has-checked:bg-accent/10 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-accent-text"
                    >
                      <input
                        type="checkbox"
                        value={source}
                        className="sr-only"
                        {...register('sources')}
                      />
                      {source}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button type="submit" variant="secondary">
                Apply filters
              </Button>
            </div>
          </div>

          <div aria-live="polite">
            {partial && (
              <p className="mb-3 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-muted">
                Some job sources are unavailable right now, so results may be incomplete.
              </p>
            )}
            {isError && (
              <p className="mb-3 text-sm text-accent-text">
                {getErrorMessage(error, 'Search failed. Please try again.')}
              </p>
            )}
            {!loaded && !isError && (
              <div className="space-y-3" role="status" aria-label="Loading jobs">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            )}
            {loaded && results.length === 0 && (
              <EmptyState
                title="No jobs matched"
                message="Try fewer keywords or remove a filter."
              />
            )}
            {results.length > 0 && (
              <>
                <p className="mb-3 text-sm text-muted">
                  Showing {results.length}
                  {nextCursor ? '+' : ''} jobs
                </p>
                <ul className="space-y-3">
                  {results.map((job, i) => (
                    <JobCard key={job.id} job={job} tourTarget={i === 0} />
                  ))}
                </ul>
              </>
            )}
            {nextCursor && (
              <Button
                type="button"
                variant="secondary"
                fullWidth={false}
                isLoading={isFetching}
                className="mt-4"
                onClick={() => runSearch(filters, nextCursor)}
              >
                Load more
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
