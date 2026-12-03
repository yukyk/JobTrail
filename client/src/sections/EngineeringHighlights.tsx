import type { ComponentType } from 'react'
import { GitMerge, Layers, RotateCcw } from 'lucide-react'
import { Reveal } from '../components/effects/Reveal'
import { ENGINEERING_HIGHLIGHTS } from '../lib/landingContent'

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  'Multi-source aggregation': Layers,
  'Dedupe by design': GitMerge,
  'Idempotent & retry-safe': RotateCcw,
}

/**
 * Replaces the reference's fabricated customer testimonial. Instead of an invented
 * quote, this states true facts about how the system is built — the actual
 * engineering problem the project solves (see docs/spec.md §1).
 */
export function EngineeringHighlights() {
  return (
    <section aria-labelledby="engineering-heading" className="bg-accent px-6 py-20 text-black">
      <div className="mx-auto max-w-5xl">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-2 text-xs font-bold tracking-widest uppercase">
            The engineering problem
          </p>
          <h2 id="engineering-heading" className="font-display text-3xl font-bold md:text-4xl">
            Three flaky, rate-limited sources. One reliable pipeline.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {ENGINEERING_HIGHLIGHTS.map((highlight) => {
            const Icon = ICONS[highlight.title]
            return (
              <Reveal key={highlight.title}>
                <div className="h-full rounded-xl border border-black/10 bg-black/5 p-6">
                  <Icon className="mb-3 h-6 w-6" aria-hidden="true" />
                  <h3 className="font-display mb-2 text-lg font-semibold">{highlight.title}</h3>
                  <p className="text-sm">{highlight.description}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
