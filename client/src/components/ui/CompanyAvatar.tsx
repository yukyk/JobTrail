import { initials } from '../../lib/initials'

export function CompanyAvatar({ name }: { name: string }) {
  return (
    <span
      className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-xs font-bold text-accent-text"
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}
