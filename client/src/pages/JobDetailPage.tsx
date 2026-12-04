import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { SaveJobButton } from '../components/jobs/SaveJobButton'
import { Card } from '../components/ui/Card'
import { CompanyAvatar } from '../components/ui/CompanyAvatar'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { useGetJobQuery } from '../api/appApi'
import { formatSalary, postedAgo } from '../lib/format'
import { sourceLinkText } from '../lib/sourceLabel'

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: job, isLoading, isError } = useGetJobQuery(id!)

  if (isLoading) return <Skeleton className="h-64" />
  if (isError || !job)
    return <EmptyState title="Job not found" message="It may no longer be listed." />

  const facts = [
    ['Location', job.location],
    ['Work style', job.remote ? 'Remote' : 'On-site'],
    ['Salary', formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency) ?? 'Not listed'],
    ['Listed', postedAgo(job.postedAt)],
  ]

  return (
    <div>
      <Link
        to="/app/jobs"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to search
      </Link>
      <div className="mb-6 flex items-center gap-3">
        <CompanyAvatar name={job.company} />
        <div>
          <h1 className="font-display text-2xl font-semibold">{job.title}</h1>
          <p className="text-sm text-muted">{job.company}</p>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_18rem]">
        <Card title="About the role">
          <p className="text-sm leading-relaxed whitespace-pre-line text-zinc-300">
            {job.description}
          </p>
        </Card>
        <Card className="lg:sticky lg:top-20">
          <dl className="mb-5 space-y-3 text-sm">
            {facts.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-3">
                <dt className="text-muted">{term}</dt>
                <dd className="text-right">{value}</dd>
              </div>
            ))}
          </dl>
          <SaveJobButton jobId={job.id} />
          <ul className="mt-4 space-y-2 border-t border-border pt-4">
            {job.sources.map((source) => (
              <li key={source.source}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-accent-text hover:underline"
                >
                  {sourceLinkText(source.source)}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
