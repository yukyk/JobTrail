import type { ApplicationStatus } from '../../lib/applicationStatus'
import { STATUS_DOT } from '../../lib/statusStyles'

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-zinc-200 capitalize">
      <span className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {status}
    </span>
  )
}
