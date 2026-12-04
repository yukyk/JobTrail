import type { ApplicationStatus } from './applicationStatus'

// Full class names so Tailwind can see them at build time.
export const STATUS_DOT: Record<ApplicationStatus, string> = {
  saved: 'bg-status-saved',
  applied: 'bg-status-applied',
  assessment: 'bg-status-assessment',
  interview: 'bg-status-interview',
  offer: 'bg-status-offer',
  rejected: 'bg-status-rejected',
  withdrawn: 'bg-status-withdrawn',
}
