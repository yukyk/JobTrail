import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  message: string
  action?: ReactNode
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <p className="font-display font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
