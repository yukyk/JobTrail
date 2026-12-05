import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useListAllApplicationsQuery } from '../api/appApi'
import { Card } from '../components/ui/Card'
import { CompanyAvatar } from '../components/ui/CompanyAvatar'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'
import { StatusBadge } from '../components/ui/StatusBadge'
import { funnel, kpis, recentActivity, upcomingFollowUps } from '../lib/analytics'
import { formatFollowUp, isOverdue } from '../lib/format'

// Loaded on demand so Recharts stays out of the main bundle.
const AppliedChart = lazy(() => import('../components/charts/AppliedChart'))
const StatusDonut = lazy(() => import('../components/charts/StatusDonut'))

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function DashboardPage() {
  const { data, isLoading, isError, refetch } = useListAllApplicationsQuery()
  const apps = data ?? []

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="How your job search is going." />

      {isLoading && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" role="status" aria-label="Loading">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {isError && (
        <EmptyState
          title="Could not load your dashboard"
          message="Check your connection and try again."
          action={
            <button type="button" onClick={refetch} className="text-sm text-accent-text underline">
              Retry
            </button>
          }
        />
      )}

      {data && apps.length === 0 && (
        <EmptyState
          title="Nothing tracked yet"
          message="Save a job to your pipeline and your numbers will show up here."
          action={
            <Link to="/app/jobs" className="text-sm text-accent-text underline">
              Search jobs
            </Link>
          }
        />
      )}

      {apps.length > 0 && <DashboardContent apps={apps} />}
    </div>
  )
}

function DashboardContent({ apps }: { apps: Parameters<typeof kpis>[0] }) {
  const stages = funnel(apps)
  const followUps = upcomingFollowUps(apps)
  const top = Math.max(stages[0].count, 1)

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis(apps).map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-border bg-surface p-5">
            <dt className="text-xs font-medium text-muted">{kpi.label}</dt>
            <dd className="font-display mt-2 text-3xl font-bold">
              {kpi.value}
              {kpi.unit}
            </dd>
            <dd className="mt-1 text-xs text-muted">
              {kpi.delta > 0 ? '▲ +' : kpi.delta < 0 ? '▼ ' : ''}
              {kpi.delta === 0 ? 'No change' : `${kpi.delta}${kpi.unit && ' pts'}`} vs 30 days ago
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card title="Applications over time">
          <Suspense fallback={<Skeleton className="h-60" />}>
            <AppliedChart applications={apps} />
          </Suspense>
        </Card>
        <Card title="Status breakdown">
          <Suspense fallback={<Skeleton className="h-48" />}>
            <StatusDonut applications={apps} />
          </Suspense>
        </Card>
      </div>

      <Card title="Pipeline funnel">
        <ul className="space-y-3">
          {stages.map(({ stage, count }, i) => (
            <li key={stage} className="grid grid-cols-[6rem_1fr_5rem] items-center gap-3 text-sm">
              <span className="text-zinc-300 capitalize">{stage}</span>
              <span className="h-5 rounded bg-surface-2" aria-hidden="true">
                <span
                  className="block h-full rounded bg-accent"
                  style={{ width: `${(count / top) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums">
                {count}
                {i > 0 && stages[i - 1].count > 0 && (
                  <span className="ml-2 text-xs text-muted">
                    {Math.round((count / stages[i - 1].count) * 100)}%
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Percentages show conversion from the stage above.</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Upcoming follow-ups">
          {followUps.length === 0 && <p className="text-sm text-muted">No follow-ups scheduled.</p>}
          <ul className="divide-y divide-border">
            {followUps.map((app) => {
              const overdue = isOverdue(app.followUpAt!)
              return (
                <li key={app.id}>
                  <Link
                    to={`/app/applications/${app.id}`}
                    className="flex items-center gap-3 py-3 hover:bg-white/5"
                  >
                    <CompanyAvatar name={app.company} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{app.title}</span>
                      <span className="block truncate text-xs text-muted">{app.company}</span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <StatusBadge status={app.status} />
                      <span className={`text-xs ${overdue ? 'text-accent-text' : 'text-muted'}`}>
                        {overdue ? 'Overdue · ' : ''}
                        {formatFollowUp(app.followUpAt!, { month: 'short', day: 'numeric' })}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card title="Recent activity">
          <ol className="space-y-4 border-l border-border pl-4">
            {recentActivity(apps).map((item) => (
              <li key={`${item.applicationId}-${item.at}-${item.text}`} className="text-sm">
                <Link
                  to={`/app/applications/${item.applicationId}`}
                  className="font-medium hover:text-accent-text"
                >
                  {item.company}
                </Link>
                <p className="text-muted">{item.text}</p>
                <p className="text-xs text-muted">{formatDate(item.at)}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  )
}
