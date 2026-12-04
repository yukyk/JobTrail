import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ALL_APPLICATIONS, useListApplicationsQuery } from '../api/appApi'
import { Button } from '../components/forms/Button'
import { AddApplicationForm } from '../components/pipeline/AddApplicationForm'
import { ApplicationTable } from '../components/pipeline/ApplicationTable'
import { Board } from '../components/pipeline/Board'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'

const VIEWS = ['board', 'table'] as const

export function PipelineBoardPage() {
  const { data, isLoading, isError } = useListApplicationsQuery(ALL_APPLICATIONS)
  const [view, setView] = useState<(typeof VIEWS)[number]>('board')
  const [filter, setFilter] = useState('')
  const [adding, setAdding] = useState(false)

  const applications = data?.data ?? []
  const visible = applications.filter((a) =>
    `${a.title} ${a.company}`.toLowerCase().includes(filter.trim().toLowerCase()),
  )

  return (
    <div>
      <PageHeader
        title="Pipeline"
        subtitle="Every application and the stage it is in."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              aria-label="Filter applications"
              placeholder="Filter by role or company"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-lg border border-border bg-white/5 px-3 py-1.5 text-sm placeholder:text-zinc-500"
            />
            <div
              data-tour="view"
              role="group"
              aria-label="View"
              className="flex rounded-lg border border-border p-0.5"
            >
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1 text-sm capitalize ${
                    view === v
                      ? 'bg-accent font-semibold text-black'
                      : 'text-muted hover:text-white'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <Button fullWidth={false} onClick={() => setAdding(true)} aria-expanded={adding}>
              Add manually
            </Button>
          </div>
        }
      />

      {adding && <AddApplicationForm onDone={() => setAdding(false)} />}

      {isLoading && <Skeleton className="h-96" />}
      {isError && <EmptyState title="Could not load your pipeline" message="Please try again." />}
      {data && applications.length === 0 && (
        <EmptyState
          title="Your pipeline is empty"
          message="Save a job to get started."
          action={
            <Link to="/app/jobs" className="text-sm text-accent-text underline">
              Search jobs
            </Link>
          }
        />
      )}
      {applications.length > 0 &&
        (view === 'board' ? (
          <Board applications={visible} />
        ) : (
          <ApplicationTable applications={visible} />
        ))}
    </div>
  )
}
