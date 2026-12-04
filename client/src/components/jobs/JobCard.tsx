import { Link } from 'react-router-dom'
import { ExternalLink, MapPin } from 'lucide-react'
import type { Job } from '../../api/contract'
import { formatSalary, postedAgo } from '../../lib/format'
import { sourceLinkText } from '../../lib/sourceLabel'
import { CompanyAvatar } from '../ui/CompanyAvatar'
import { SaveJobButton } from './SaveJobButton'

export function JobCard({ job, tourTarget }: { job: Job; tourTarget?: boolean }) {
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency)

  return (
    <li className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent/40">
      <div className="flex flex-wrap items-start gap-3">
        <CompanyAvatar name={job.company} />
        {/* The basis makes the save button wrap below on narrow screens instead of overlapping. */}
        <div className="min-w-0 flex-1 basis-48 break-words">
          <Link
            to={`/app/jobs/${job.id}`}
            className="font-display font-semibold hover:text-accent-text"
          >
            {job.title}
          </Link>
          <p className="text-sm text-zinc-300">{job.company}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              {job.location}
            </span>
            {job.remote && (
              <span className="rounded-full bg-accent/10 px-2 py-0.5 text-accent-text">Remote</span>
            )}
            {salary && <span>{salary}</span>}
            <span>{postedAgo(job.postedAt)}</span>
          </p>
        </div>
        <div className="ml-auto" data-tour={tourTarget ? 'save' : undefined}>
          <SaveJobButton jobId={job.id} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 border-t border-border pt-3">
        {job.sources.map((source) => (
          <a
            key={source.url}
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-accent-text hover:underline"
          >
            {sourceLinkText(source.source)}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ))}
      </div>
    </li>
  )
}
