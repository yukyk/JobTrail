import { Check } from 'lucide-react'
import type { Application } from '../../api/contract'

const STEPS = ['saved', 'applied', 'assessment', 'interview', 'offer'] as const

export function StageStepper({ application }: { application: Application }) {
  const visited = new Set<string>(application.statusHistory.map((h) => h.to))

  return (
    <ol className="flex flex-wrap gap-2">
      {STEPS.map((step) => {
        const current = step === application.status
        const done = visited.has(step) && !current
        return (
          <li key={step} aria-current={current ? 'step' : undefined} className="min-w-24 flex-1">
            <span
              className={`block h-1.5 rounded-full ${visited.has(step) ? 'bg-accent' : 'bg-surface-2'}`}
              aria-hidden="true"
            />
            <span
              className={`mt-2 flex items-center gap-1 text-xs capitalize ${
                current ? 'font-semibold text-white' : 'text-muted'
              }`}
            >
              {done && <Check className="h-3 w-3" aria-label="done" />}
              {step}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
