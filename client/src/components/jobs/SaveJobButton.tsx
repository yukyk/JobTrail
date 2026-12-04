import { Check, Plus } from 'lucide-react'
import {
  ALL_APPLICATIONS,
  useCreateApplicationMutation,
  useListApplicationsQuery,
} from '../../api/appApi'
import { Button } from '../forms/Button'

/** "Saved" comes from the pipeline itself, so it survives a reload. */
export function SaveJobButton({ jobId }: { jobId: string }) {
  const { data } = useListApplicationsQuery(ALL_APPLICATIONS)
  const [createApplication, { isLoading, isError }] = useCreateApplicationMutation()
  const saved = data?.data.some((a) => a.jobId === jobId) ?? false
  const Icon = saved ? Check : Plus

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant={saved ? 'secondary' : 'primary'}
        fullWidth={false}
        disabled={saved}
        isLoading={isLoading}
        onClick={() => createApplication({ jobId })}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {saved ? 'In pipeline' : 'Save to pipeline'}
      </Button>
      {isError && (
        <p role="alert" className="text-xs text-accent-text">
          Could not save. Try again.
        </p>
      )}
    </div>
  )
}
