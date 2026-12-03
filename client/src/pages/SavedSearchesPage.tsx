import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { savedSearchInputSchema, type SavedSearch, type SavedSearchInput } from '../api/contract'
import {
  useCreateSavedSearchMutation,
  useDeleteSavedSearchMutation,
  useListMatchesQuery,
  useListSavedSearchesQuery,
  useMarkMatchesSeenMutation,
  useUpdateSavedSearchMutation,
} from '../api/appApi'

const EMPTY_VALUES: SavedSearchInput = {
  name: '',
  query: '',
  location: '',
  remoteOnly: false,
  sources: [],
  notifyEmail: false,
}

function MatchesList({ savedSearchId }: { savedSearchId: string }) {
  const { data } = useListMatchesQuery(savedSearchId)
  const [markSeen] = useMarkMatchesSeenMutation()
  const matches = data?.data ?? []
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
        <div key={match.id} className="rounded-lg border border-white/10 bg-black p-2 text-xs">
          <span className={match.seen ? 'text-muted' : 'text-white'}>
            {match.job.title} · {match.job.company}
          </span>
        </div>
      ))}
    </div>
  )
}

export function SavedSearchesPage() {
  const { data: savedSearches, isLoading, isError } = useListSavedSearchesQuery()
  const [createSavedSearch] = useCreateSavedSearchMutation()
  const [updateSavedSearch] = useUpdateSavedSearchMutation()
  const [deleteSavedSearch] = useDeleteSavedSearchMutation()
  const [editingId, setEditingId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SavedSearchInput>({ resolver: zodResolver(savedSearchInputSchema), defaultValues: EMPTY_VALUES })

  const onSubmit = async (values: SavedSearchInput) => {
    if (editingId) {
      await updateSavedSearch({ id: editingId, patch: values })
        .unwrap()
        .catch(() => null)
      setEditingId(null)
    } else {
      await createSavedSearch(values)
        .unwrap()
        .catch(() => null)
    }
    reset(EMPTY_VALUES)
  }

  const onEdit = (search: SavedSearch) => {
    setEditingId(search.id)
    reset(search)
  }

  return (
    <div>
      <h1 className="font-display mb-6 text-2xl font-semibold">Saved searches</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="mb-8 grid gap-4 sm:grid-cols-2" noValidate>
        <TextField label="Name" id="name" error={errors.name?.message} {...register('name')} />
        <TextField label="Keywords" id="query" error={errors.query?.message} {...register('query')} />
        <TextField label="Location" id="location" {...register('location')} />
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" {...register('remoteOnly')} /> Remote only
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" {...register('notifyEmail')} /> Notify by email
          </label>
        </div>
        <Button type="submit" fullWidth={false} className="sm:col-span-2">
          {editingId ? 'Save changes' : 'Create saved search'}
        </Button>
      </form>

      {isLoading && <p className="text-muted">Loading…</p>}
      {isError && <p className="text-accent-text">Could not load saved searches.</p>}
      {savedSearches?.length === 0 && <p className="text-muted">No saved searches yet.</p>}

      <div className="space-y-4">
        {savedSearches?.map((search) => (
          <div key={search.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold">{search.name}</h2>
                <p className="text-xs text-muted">
                  &ldquo;{search.query}&rdquo;{search.location ? ` · ${search.location}` : ''}
                </p>
              </div>
              <div className="flex gap-3 text-xs">
                <button type="button" onClick={() => onEdit(search)} className="text-zinc-400 hover:text-white">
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
