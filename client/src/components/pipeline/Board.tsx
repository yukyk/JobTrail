import { Link } from 'react-router-dom'
import type { Application } from '../../api/contract'
import type { ApplicationStatus } from '../../lib/applicationStatus'
import { isClosed } from '../../lib/analytics'
import { daysSince, formatFollowUp, isOverdue } from '../../lib/format'
import { STATUS_DOT } from '../../lib/statusStyles'
import { CompanyAvatar } from '../ui/CompanyAvatar'
import { StatusBadge } from '../ui/StatusBadge'
import { MoveSelect } from './MoveSelect'

const COLUMNS: ApplicationStatus[] = ['saved', 'applied', 'assessment', 'interview', 'offer']

function PipelineCard({ application }: { application: Application }) {
  const history = application.statusHistory
  const days = daysSince(history[history.length - 1]?.at ?? application.updatedAt)
  const closed = isClosed(application.status)
  const { followUpAt } = application
  const overdue = followUpAt ? isOverdue(followUpAt) : false

  return (
    <li className="space-y-2 rounded-lg border border-border bg-bg p-3">
      <div className="flex items-start gap-2">
        <CompanyAvatar name={application.company} />
        <div className="min-w-0">
          <Link
            to={`/app/applications/${application.id}`}
            className="text-sm font-medium hover:text-accent-text"
          >
            {application.title}
          </Link>
          <p className="truncate text-xs text-muted">{application.company}</p>
        </div>
      </div>
      <p className="text-xs text-muted">{application.location}</p>
      {closed ? (
        <StatusBadge status={application.status} />
      ) : (
        <p className="text-xs text-muted">{days}d in this stage</p>
      )}
      {followUpAt && !closed && (
        <p
          className={`inline-block rounded-full border px-2 py-0.5 text-xs ${
            overdue ? 'border-accent text-accent-text' : 'border-border text-muted'
          }`}
        >
          {overdue ? 'Overdue' : 'Follow up'} · {formatFollowUp(followUpAt)}
        </p>
      )}
      <MoveSelect application={application} />
    </li>
  )
}

export function Board({ applications }: { applications: Application[] }) {
  const closed = applications.filter((a) => isClosed(a.status))

  return (
    <div className="space-y-4">
      <div className="flex gap-3 overflow-x-auto pb-2">
        {COLUMNS.map((status) => {
          const items = applications.filter((a) => a.status === status)
          return (
            <section
              key={status}
              className="w-60 shrink-0 rounded-xl border border-border bg-surface xl:w-auto xl:min-w-0 xl:flex-1"
            >
              <div className={`h-1 rounded-t-xl ${STATUS_DOT[status]}`} aria-hidden="true" />
              <h2 className="flex items-center justify-between px-3 py-2 text-sm font-semibold capitalize">
                {status}
                <span className="rounded-full bg-surface-2 px-2 text-xs text-muted">
                  {items.length}
                </span>
              </h2>
              <ul className="max-h-[65vh] space-y-2 overflow-y-auto px-2 pb-2">
                {items.map((application) => (
                  <PipelineCard key={application.id} application={application} />
                ))}
              </ul>
              {items.length === 0 && <p className="px-3 pb-4 text-xs text-muted">Nothing here.</p>}
            </section>
          )
        })}
      </div>

      {closed.length > 0 && (
        <details className="rounded-xl border border-border bg-surface p-3">
          <summary className="cursor-pointer text-sm font-semibold">
            Closed ({closed.length})
          </summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {closed.map((application) => (
              <PipelineCard key={application.id} application={application} />
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
