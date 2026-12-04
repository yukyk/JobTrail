import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'
import { savedSearchInputSchema, type SavedSearch, type SavedSearchInput } from '../api/contract'
import {
  useCreateSavedSearchMutation,
  useDeleteSavedSearchMutation,
  useListMatchesQuery,
  useListSavedSearchesQuery,
  useMarkMatchesSeenMutation,
  useUpdateSavedSearchMutation,
} from '../api/appApi'
import { getErrorMessage } from '../api/errors'

const EMPTY_VALUES: SavedSearchInput = {
  name: '',
  query: '',
  location: '',
  remoteOnly: false,
  sources: [],
  notifyEmail: false,
}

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

export function SavedSearchesPage() {
  const { data: savedSearches, isLoading, isError, refetch } = useListSavedSearchesQuery()
  const [createSavedSearch] = useCreateSavedSearchMutation()
  const [updateSavedSearch] = useUpdateSavedSearchMutation()
  const [deleteSavedSearch] = useDeleteSavedSearchMutation()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [failure, setFailure] = useState('')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SavedSearchInput>({
    resolver: zodResolver(savedSearchInputSchema),
    defaultValues: EMPTY_VALUES,
  })

  const onSubmit = async (values: SavedSearchInput) => {
    setFailure('')
    const { error } = editingId
      ? await updateSavedSearch({ id: editingId, patch: values })
      : await createSavedSearch(values)
    // On failure the form keeps what was typed.
    if (error) {
      setFailure(getErrorMessage(error, 'Could not save this search. Please try again.'))
      return
    }
    setEditingId(null)
    reset(EMPTY_VALUES)
  }

  const onEdit = (search: SavedSearch) => {
    setEditingId(search.id)
    reset(search)
  }

  return (
    <div>
      <PageHeader title="Saved searches" subtitle="Keep a search and review its new matches." />

      <Card title={editingId ? 'Edit search' : 'New search'} className="mb-6">
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-x-4 sm:grid-cols-2" noValidate>
          <TextField label="Name" id="name" error={errors.name?.message} {...register('name')} />
          <TextField
            label="Keywords"
            id="query"
            error={errors.query?.message}
            {...register('query')}
          />
          <TextField label="Location" id="location" {...register('location')} />
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" {...register('remoteOnly')} /> Remote only
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" {...register('notifyEmail')} /> Notify by email
            </label>
          </div>
          {failure && (
            <p role="alert" className="mb-3 text-sm text-accent-text sm:col-span-2">
              {failure}
            </p>
          )}
          <Button type="submit" fullWidth={false} className="sm:col-span-2">
            {editingId ? 'Save changes' : 'Create saved search'}
          </Button>
        </form>
      </Card>

      {isLoading && <Skeleton className="h-32" />}
      {isError && (
        <EmptyState
          title="Could not load saved searches"
          message="Check your connection and try again."
          action={
            <button type="button" onClick={refetch} className="text-sm text-accent-text underline">
              Retry
            </button>
          }
        />
      )}
      {savedSearches?.length === 0 && (
        <EmptyState
          title="No saved searches yet"
          message="Create one above to start collecting matches."
        />
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {savedSearches?.map((search) => (
          <div key={search.id} className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold">{search.name}</h2>
                <p className="text-xs text-muted">
                  &ldquo;{search.query}&rdquo;{search.location ? ` · ${search.location}` : ''}
                </p>
              </div>
              <div className="flex gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => onEdit(search)}
                  className="text-zinc-400 hover:text-white"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedSearch(search.id)}
                  className="text-accent-text hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
            <MatchesList savedSearchId={search.id} />
          </div>
        ))}
      </div>
    </div>
  )
}
