import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Button } from '../components/forms/Button'
import { useCreateApplicationMutation, useGetJobQuery } from '../api/appApi'

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: job, isLoading, isError } = useGetJobQuery(id!)
  const [createApplication, { isLoading: isSaving }] = useCreateApplicationMutation()
  const [saved, setSaved] = useState(false)

  if (isLoading) return <p className="text-muted">Loading…</p>
  if (isError || !job) return <p className="text-accent-text">Job not found.</p>

  const onSave = async () => {
    const result = await createApplication({ jobId: job.id })
      .unwrap()
      .catch(() => null)
    if (result) setSaved(true)
  }

  return (
    <div>
      <h1 className="font-display mb-2 text-2xl font-semibold">{job.title}</h1>
      <p className="mb-6 text-muted">
        {job.company} · {job.location}
        {job.remote ? ' · Remote' : ''}
      </p>

      <Button
        variant="secondary"
        fullWidth={false}
        disabled={saved}
        isLoading={isSaving}
        onClick={onSave}
        className="mb-6"
      >
        {saved ? 'Saved to pipeline' : 'Save to pipeline'}
      </Button>

      <p className="mb-6 whitespace-pre-line text-zinc-300">{job.description}</p>

      <a
        href={job.sources[0]?.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-sm text-accent-text hover:underline"
      >
        View original listing on {job.sources[0]?.source}
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  )
}
