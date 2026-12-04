import { useUpdateApplicationMutation } from '../../api/appApi'
import type { Application } from '../../api/contract'
import { ALLOWED_TRANSITIONS, type ApplicationStatus } from '../../lib/applicationStatus'

/** Only offers transitions the status map allows. */
export function MoveSelect({ application }: { application: Application }) {
  const [updateApplication, { isLoading, isError }] = useUpdateApplicationMutation()
  const next = ALLOWED_TRANSITIONS[application.status]
  if (next.length === 0) return null

  return (
    <div>
      <select
        aria-label={`Move ${application.title} at ${application.company}`}
        value=""
        disabled={isLoading}
        onChange={(e) =>
          updateApplication({
            id: application.id,
            patch: { status: e.target.value as ApplicationStatus },
          })
        }
        className="w-full rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-xs text-zinc-200 capitalize disabled:opacity-60"
      >
        <option value="" disabled>
          Move to…
        </option>
        {next.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
      {isError && (
        <p role="alert" className="mt-1 text-xs text-accent-text">
          Move failed.
        </p>
      )}
    </div>
  )
}
