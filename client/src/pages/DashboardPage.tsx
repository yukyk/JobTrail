import { Link } from 'react-router-dom'
import { useGetApplicationsSummaryQuery } from '../api/appApi'
import { APPLICATION_STATUSES } from '../lib/applicationStatus'

export function DashboardPage() {
  const { data: summary, isLoading, isError } = useGetApplicationsSummaryQuery()

  return (
    <div>
      <h1 className="font-display mb-6 text-2xl font-semibold">Dashboard</h1>

      {isLoading && <p className="text-muted">Loading…</p>}
      {isError && <p className="text-accent-text">Could not load your summary.</p>}

      {summary && (
        <div className="mb-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {APPLICATION_STATUSES.map((status) => (
            <div
              key={status}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-center"
            >
              <div className="font-display text-2xl font-bold text-accent">{summary[status]}</div>
              <div className="text-xs text-muted capitalize">{status}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-4">
        <Link
          to="/app/jobs"
          className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
        >
          Search jobs
        </Link>
        <Link
          to="/app/pipeline"
          className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
        >
          View pipeline
        </Link>
        <Link
          to="/app/saved-searches"
          className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
        >
          Saved searches
        </Link>
      </div>
    </div>
  )
}
