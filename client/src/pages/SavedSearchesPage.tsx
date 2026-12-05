import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { SavedSearchCard } from '../components/savedSearches/SavedSearchCard'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'
import { savedSearchInputSchema, type SavedSearch, type SavedSearchInput } from '../api/contract'
import {
  useCreateSavedSearchMutation,
  useListSavedSearchesQuery,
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

export function SavedSearchesPage() {
  const { data: savedSearches, isLoading, isError, refetch } = useListSavedSearchesQuery()
  const [createSavedSearch] = useCreateSavedSearchMutation()
  const [updateSavedSearch] = useUpdateSavedSearchMutation()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [failure, setFailure] = useState('')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SavedSearchInput>({
    resolver: zodResolver(savedSearchInputSchema),
    defaultValues: EMPTY_VALUES,
  })

  const stopEditing = () => {
    setEditingId(null)
    setFailure('')
    reset(EMPTY_VALUES)
  }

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
    stopEditing()
  }

  const onEdit = (search: SavedSearch) => {
    setEditingId(search.id)
    setFailure('')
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
          <div className="flex gap-3 sm:col-span-2">
            <Button type="submit" fullWidth={false} isLoading={isSubmitting}>
              {editingId ? 'Save changes' : 'Create saved search'}
            </Button>
            {editingId && (
              <Button
                variant="secondary"
                fullWidth={false}
                disabled={isSubmitting}
                onClick={stopEditing}
              >
                Cancel
              </Button>
            )}
          </div>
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
          <SavedSearchCard
            key={search.id}
            search={search}
            onEdit={() => onEdit(search)}
            onDeleted={() => {
              if (editingId === search.id) stopEditing()
            }}
          />
        ))}
      </div>
    </div>
  )
}
