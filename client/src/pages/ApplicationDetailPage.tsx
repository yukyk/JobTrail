import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import { MoveSelect } from '../components/pipeline/MoveSelect'
import { StageStepper } from '../components/pipeline/StageStepper'
import { Card } from '../components/ui/Card'
import { CompanyAvatar } from '../components/ui/CompanyAvatar'
import { ConfirmDelete } from '../components/ui/ConfirmDelete'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  useAddApplicationNoteMutation,
  useDeleteApplicationMutation,
  useGetApplicationQuery,
  useUpdateApplicationMutation,
} from '../api/appApi'
import { addNoteRequestSchema, type AddNoteRequest } from '../api/contract'
import { getErrorMessage } from '../api/errors'
import { formatDate } from '../lib/format'

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: application, isLoading, isError } = useGetApplicationQuery(id!)
  const [
    updateApplication,
    { isLoading: isSavingDate, isError: dateFailed, reset: clearDateError },
  ] = useUpdateApplicationMutation()
  const [addNote, { isLoading: isAddingNote }] = useAddApplicationNoteMutation()
  const [followUpAt, setFollowUpAt] = useState('')
  const [
    deleteApplication,
    { isLoading: isDeleting, error: deleteError, reset: clearDeleteError },
  ] = useDeleteApplicationMutation()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddNoteRequest>({ resolver: zodResolver(addNoteRequestSchema) })

  useEffect(() => {
    setFollowUpAt(application?.followUpAt?.slice(0, 10) ?? '')
  }, [application?.followUpAt])

  if (isLoading) return <Skeleton className="h-64" />
  if (isError || !application) {
    return <EmptyState title="Application not found" message="It may have been removed." />
  }

  const onAddNote = async (values: AddNoteRequest) => {
    const result = await addNote({ id: application.id, text: values.text })
      .unwrap()
      .catch(() => null)
    if (result) reset({ text: '' })
  }

  const onDelete = async () => {
    const result = await deleteApplication(application.id)
    if (!result.error) navigate('/app/pipeline', { replace: true })
  }

  const keep = () => {
    clearDeleteError()
    setConfirmingDelete(false)
  }

  return (
    <div className="space-y-4">
      <Link
        to="/app/pipeline"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to pipeline
      </Link>

      <Card>
        <div className="mb-5 flex flex-wrap items-start gap-3">
          <CompanyAvatar name={application.company} />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-semibold">{application.title}</h1>
            <p className="text-sm text-muted">
              {application.company}
              {application.location ? ` · ${application.location}` : ''}
            </p>
            {application.url && (
              <a
                href={application.url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs text-accent-text hover:underline"
              >
                View original listing <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={application.status} />
            <MoveSelect application={application} />
          </div>
        </div>
        <StageStepper application={application} />
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <Card title="Notes">
          {application.notes.length === 0 && (
            <p className="mb-4 text-sm text-muted">No notes yet.</p>
          )}
          <ul className="mb-4 space-y-2">
            {application.notes.map((note) => (
              <li key={note.at} className="rounded-lg border border-border bg-bg p-3 text-sm">
                <p>{note.text}</p>
                <p className="mt-1 text-xs text-muted">{formatDate(note.at)}</p>
              </li>
            ))}
          </ul>
          <form onSubmit={handleSubmit(onAddNote)} noValidate>
            <TextField
              label="Add a note"
              id="note"
              error={errors.text?.message}
              {...register('text')}
            />
            <Button type="submit" fullWidth={false} isLoading={isAddingNote}>
              Add note
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card title="Follow-up">
            <TextField
              label="Follow-up date"
              id="followUpAt"
              type="date"
              value={followUpAt}
              onChange={(e) => {
                setFollowUpAt(e.target.value)
                clearDateError()
              }}
            />
            {dateFailed && (
              <p role="alert" className="mb-3 text-sm text-accent-text">
                Could not save the date. Please try again.
              </p>
            )}
            <Button
              variant="secondary"
              isLoading={isSavingDate}
              onClick={() =>
                updateApplication({ id: application.id, patch: { followUpAt: followUpAt || null } })
              }
            >
              Save date
            </Button>
          </Card>
          <Card title="Status history">
            <ol className="space-y-4 border-l border-border pl-4">
              {[...application.statusHistory].reverse().map((entry) => (
                <li key={`${entry.to}-${entry.at}`} className="text-sm">
                  <StatusBadge status={entry.to} />
                  <p className="mt-1 text-xs text-muted">
                    {entry.from ? `From ${entry.from}` : 'Created'} · {formatDate(entry.at)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
          {confirmingDelete ? (
            <ConfirmDelete
              name={application.title}
              question="Delete this application, with its notes and history?"
              isLoading={isDeleting}
              error={
                deleteError &&
                getErrorMessage(deleteError, 'Could not delete this application. Please try again.')
              }
              onDelete={onDelete}
              onKeep={keep}
            />
          ) : (
            <Button variant="secondary" onClick={() => setConfirmingDelete(true)}>
              Delete application
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
