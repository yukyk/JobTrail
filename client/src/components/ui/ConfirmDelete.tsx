import { Button } from '../forms/Button'

interface ConfirmDeleteProps {
  /** What is being deleted, for screen readers. */
  name: string
  question: string
  isLoading: boolean
  error?: string
  onDelete: () => void
  onKeep: () => void
}

/** The second step of every delete. Focus starts on the safe choice. */
export function ConfirmDelete(props: ConfirmDeleteProps) {
  const { name, question, isLoading, error, onDelete, onKeep } = props

  return (
    <div
      role="group"
      aria-label={`Confirm deleting ${name}`}
      className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-accent/40 p-3"
    >
      <p className="mr-auto text-sm">{question}</p>
      <Button fullWidth={false} isLoading={isLoading} onClick={onDelete}>
        Delete
      </Button>
      <Button variant="secondary" fullWidth={false} disabled={isLoading} onClick={onKeep} autoFocus>
        Keep
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm text-accent-text">
          {error}
        </p>
      )}
    </div>
  )
}
