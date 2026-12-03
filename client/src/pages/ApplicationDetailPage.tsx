import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { TextField } from '../components/forms/TextField'
import { Button } from '../components/forms/Button'
import {
  useAddApplicationNoteMutation,
  useGetApplicationQuery,
  useUpdateApplicationMutation,
} from '../api/appApi'

const noteSchema = z.object({ text: z.string().min(1, 'Note cannot be empty') })
type NoteValues = z.infer<typeof noteSchema>

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: application, isLoading, isError } = useGetApplicationQuery(id!)
  const [updateApplication] = useUpdateApplicationMutation()
  const [addNote, { isLoading: isAddingNote }] = useAddApplicationNoteMutation()
  const [followUpAt, setFollowUpAt] = useState('')

  const { register, handleSubmit, reset } = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
  })

  useEffect(() => {
    if (application?.followUpAt) setFollowUpAt(application.followUpAt.slice(0, 10))
  }, [application?.followUpAt])

  if (isLoading) return <p className="text-muted">Loading…</p>
  if (isError || !application) return <p className="text-accent-text">Application not found.</p>

  const onAddNote = async (values: NoteValues) => {
    const result = await addNote({ id: application.id, text: values.text })
      .unwrap()
      .catch(() => null)
    if (result) reset()
  }

  const onSaveFollowUp = () => {
    updateApplication({ id: application.id, patch: { followUpAt: followUpAt || null } })
  }

  return (
    <div>
      <h1 className="font-display mb-2 text-2xl font-semibold">{application.title}</h1>
      <p className="mb-6 text-muted">
        {application.company} · {application.location}
      </p>

      <div className="mb-8 rounded-xl border border-white/10 bg-white/[0.02] p-5">
        <h2 className="font-display mb-3 text-sm font-semibold">Status history</h2>
        <ul className="space-y-1 text-sm text-muted">
          {application.statusHistory.map((entry, i) => (
            <li key={i}>
              {entry.from ? `${entry.from} → ${entry.to}` : `Created as ${entry.to}`} —{' '}
              {new Date(entry.at).toLocaleDateString()}
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-8 flex items-end gap-3">
        <TextField
          label="Follow-up date"
          id="followUpAt"
          type="date"
          value={followUpAt}
          onChange={(e) => setFollowUpAt(e.target.value)}
        />
        <Button variant="secondary" fullWidth={false} onClick={onSaveFollowUp}>
          Save
        </Button>
      </div>

      <div>
        <h2 className="font-display mb-3 text-sm font-semibold">Notes</h2>
        <ul className="mb-4 space-y-2">
          {application.notes.map((note, i) => (
            <li key={i} className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-sm">
              {note.text}
              <span className="ml-2 text-xs text-muted">{new Date(note.at).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
        <form onSubmit={handleSubmit(onAddNote)} className="flex items-end gap-3" noValidate>
          <TextField label="Add a note" id="note" {...register('text')} />
          <Button type="submit" fullWidth={false} isLoading={isAddingNote}>
            Add
          </Button>
        </form>
      </div>
    </div>
  )
}
