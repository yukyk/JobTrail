import { Link } from 'react-router-dom'
import { useListApplicationsQuery, useUpdateApplicationMutation } from '../api/appApi'
import { ALLOWED_TRANSITIONS, APPLICATION_STATUSES, type ApplicationStatus } from '../lib/applicationStatus'

export function PipelineBoardPage() {
  const { data, isLoading, isError } = useListApplicationsQuery()
  const [updateApplication] = useUpdateApplicationMutation()

  if (isLoading) return <p className="text-muted">Loading…</p>
  if (isError) return <p className="text-accent-text">Could not load your pipeline.</p>

  const applications = data?.data ?? []
  if (applications.length === 0) {
    return <p className="text-muted">No applications yet. Save a job to get started.</p>
  }

  return (
    <div>
      <h1 className="font-display mb-6 text-2xl font-semibold">Pipeline</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-7">
        {APPLICATION_STATUSES.map((status) => {
          const items = applications.filter((a) => a.status === status)
          return (
            <div key={status} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <h2 className="mb-3 text-xs font-bold tracking-wide text-muted uppercase">
                {status} ({items.length})
              </h2>
              <div className="space-y-3">
                {items.map((app) => (
                  <div key={app.id} className="rounded-lg border border-white/10 bg-black p-3">
                    <Link
                      to={`/app/applications/${app.id}`}
                      className="text-sm font-medium hover:text-accent"
                    >
                      {app.title}
                    </Link>
                    <p className="mb-2 text-xs text-muted">{app.company}</p>
                    <select
                      value={app.status}
                      onChange={(e) =>
                        updateApplication({
                          id: app.id,
                          patch: { status: e.target.value as ApplicationStatus },
                        })
                      }
                      className="w-full rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-white"
                    >
                      <option value={app.status}>{app.status}</option>
                      {ALLOWED_TRANSITIONS[app.status].map((next) => (
                        <option key={next} value={next}>
                          {next}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
