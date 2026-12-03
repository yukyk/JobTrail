import type { ComponentType } from 'react'
import { AlarmClock, Bell, Columns3, Search } from 'lucide-react'
import { Reveal } from '../components/effects/Reveal'
import { FEATURES } from '../lib/landingContent'

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  'Aggregated & deduped search': Search,
  'Application pipeline': Columns3,
  'Saved search alerts': Bell,
  'Follow-up reminders': AlarmClock,
}

// Alternating wide/narrow spans per row (see landingContent.ts) — each row's height
// comes from its own content, never forced, so no box carries dead space beneath it.
const SIZE_CLASSES: Record<(typeof FEATURES)[number]['size'], string> = {
  wide: 'lg:col-span-4',
  narrow: 'lg:col-span-2',
}

export function Features() {
  return (
    <section id="features" aria-labelledby="features-heading" className="scroll-mt-28 px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto mb-16 max-w-2xl text-center">
          <h2
            id="features-heading"
            className="font-display mb-4 text-3xl font-semibold tracking-tight md:text-4xl"
          >
            What <span className="text-accent">JobTrail</span> actually does
          </h2>
          <p className="text-muted">
            A small, focused set of features — nothing here is a placeholder for a future
            upsell.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
          {FEATURES.map((feature) => {
            const Icon = ICONS[feature.title]
            return (
              <Reveal key={feature.title} className={SIZE_CLASSES[feature.size]}>
                <div className="flex h-full flex-col rounded-xl border border-white/10 bg-gradient-to-b from-zinc-900/50 to-black p-8">
                  <div className="mb-4 inline-flex w-fit rounded-lg border border-white/10 bg-white/5 p-3 text-accent">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mb-2 text-xl font-semibold text-white">
                    {feature.title}
                  </h3>
                  <p className="text-muted">{feature.description}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
