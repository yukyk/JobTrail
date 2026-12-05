import { useState } from 'react'
import {
  useDeleteSavedSearchMutation,
  useListMatchesQuery,
  useMarkMatchesSeenMutation,
} from '../../api/appApi'
import type { SavedSearch } from '../../api/contract'
import { getErrorMessage } from '../../api/errors'
import { Button } from '../forms/Button'
import { Skeleton } from '../ui/Skeleton'

function MatchesList({ savedSearchId }: { savedSearchId: string }) {
  const { data, isLoading, isError } = useListMatchesQuery(savedSearchId)
  const [markSeen] = useMarkMatchesSeenMutation()
  const matches = data?.data ?? []
  if (isLoading) return <Skeleton className="mt-3 h-8" />
  if (isError) return <p className="mt-3 text-xs text-accent-text">Could not load matches.</p>
  if (matches.length === 0) return <p className="text-xs text-muted">No matches yet.</p>

  const unseenCount = matches.filter((m) => !m.seen).length
  return (
    <div className="mt-3 space-y-2">
      {unseenCount > 0 && (
        <button
          type="button"
          onClick={() => markSeen(savedSearchId)}
          className="text-xs text-accent-text hover:underline"
        >
          Mark all {unseenCount} as seen
        </button>
      )}
      {matches.map((match) => (
        <div
          key={match.id}
          className="flex items-center gap-2 rounded-lg border border-border bg-bg p-2 text-xs"
        >
          {!match.seen && (
            <span className="rounded-full bg-accent px-2 py-0.5 font-semibold text-black">New</span>
          )}
          <span className={match.seen ? 'text-muted' : 'text-white'}>
            {match.job.title} · {match.job.company}
          </span>
        </div>
      ))}
    </div>
  )
}

interface SavedSearchCardProps {
  search: SavedSearch
  onEdit: () => void
  onDeleted: () => void
}

export function SavedSearchCard({ search, onEdit, onDeleted }: SavedSearchCardProps) {
  const [deleteSavedSearch, { isLoading, error, reset }] = useDeleteSavedSearchMutation()
  const [confirming, setConfirming] = useState(false)

  const onDelete = async () => {
    const result = await deleteSavedSearch(search.id)
    if (!result.error) onDeleted()
  }

  const keep = () => {
    reset()
    setConfirming(false)
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold">{search.name}</h2>
          <p className="text-xs text-muted">
            &ldquo;{search.query}&rdquo;{search.location ? ` · ${search.location}` : ''}
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          <button type="button" onClick={onEdit} className="text-zinc-400 hover:text-white">
            Edit
          </button>
          {!confirming && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="text-accent-text hover:underline"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {confirming && (
        <div
          role="group"
          aria-label={`Confirm deleting ${search.name}`}
          className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-accent/40 p-3"
        >
          <p className="mr-auto text-sm">Delete this search?</p>
          <Button fullWidth={false} isLoading={isLoading} onClick={onDelete}>
            Delete
          </Button>
          <Button
            variant="secondary"
            fullWidth={false}
            disabled={isLoading}
            onClick={keep}
            autoFocus
          >
            Keep
          </Button>
          {error && (
            <p role="alert" className="w-full text-sm text-accent-text">
              {getErrorMessage(error, 'Could not delete this search. Please try again.')}
            </p>
          )}
        </div>
      )}

      <MatchesList savedSearchId={search.id} />
    </div>
  )
}
