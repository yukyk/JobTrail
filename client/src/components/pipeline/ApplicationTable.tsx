import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Application } from '../../api/contract'
import { APPLICATION_STATUSES } from '../../lib/applicationStatus'
import { formatDate } from '../../lib/format'
import { StatusBadge } from '../ui/StatusBadge'

const COLUMNS = [
  ['company', 'Company'],
  ['title', 'Role'],
  ['status', 'Status'],
  ['appliedAt', 'Applied'],
  ['updatedAt', 'Last updated'],
] as const
type SortKey = (typeof COLUMNS)[number][0]

function sortValue(application: Application, key: SortKey) {
  // Statuses sort in pipeline order, not alphabetically.
  if (key === 'status') return String(APPLICATION_STATUSES.indexOf(application.status))
  return application[key] ?? ''
}

export function ApplicationTable({ applications }: { applications: Application[] }) {
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({
    key: 'updatedAt',
    ascending: false,
  })

  const rows = [...applications].sort(
    (a, b) =>
      sortValue(a, sort.key).localeCompare(sortValue(b, sort.key)) * (sort.ascending ? 1 : -1),
  )

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className="w-full min-w-xl text-left text-sm">
        <thead className="border-b border-border text-xs text-muted">
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th
                key={key}
                aria-sort={
                  sort.key === key ? (sort.ascending ? 'ascending' : 'descending') : undefined
                }
                className="px-4 py-3 font-medium"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSort({ key, ascending: sort.key === key ? !sort.ascending : true })
                  }
                  className="hover:text-white"
                >
                  {label}
                  {sort.key === key && (
                    <span aria-hidden="true">{sort.ascending ? ' ↑' : ' ↓'}</span>
                  )}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((a) => (
            <tr key={a.id} className="hover:bg-white/5">
              <td className="px-4 py-3">{a.company}</td>
              <td className="px-4 py-3">
                <Link
                  to={`/app/applications/${a.id}`}
                  className="font-medium hover:text-accent-text"
                >
                  {a.title}
                </Link>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={a.status} />
              </td>
              <td className="px-4 py-3 text-muted">
                {a.appliedAt ? formatDate(a.appliedAt) : '—'}
              </td>
              <td className="px-4 py-3 text-muted">{formatDate(a.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
