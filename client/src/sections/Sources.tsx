import { ExternalLink, FilePlus2 } from 'lucide-react'
import { Reveal } from '../components/effects/Reveal'
import { JOB_SOURCES } from '../lib/landingContent'

export function Sources() {
  return (
    <section id="sources" aria-labelledby="sources-heading" className="scroll-mt-28 px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto mb-16 max-w-2xl text-center">
          <h2
            id="sources-heading"
            className="font-display mb-4 text-3xl font-semibold tracking-tight md:text-4xl"
          >
            Pulled from <span className="text-accent">real job sources</span>
          </h2>
          <p className="text-muted">
            JobTrail aggregates listings from a few public job APIs and links back to the
            original posting on every result, as their terms require.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {JOB_SOURCES.map((source) => (
            <Reveal key={source.name}>
              <div className="h-full rounded-xl border border-white/10 bg-gradient-to-b from-zinc-900/50 to-black p-6">
                <h3 className="font-display mb-2 text-lg font-semibold text-white">
                  {source.name}
                </h3>
                <p className="mb-4 text-sm text-muted">{source.coverage}</p>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
                >
                  {source.linkLabel}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </Reveal>
          ))}

          <Reveal>
            <div className="h-full rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6">
              <div className="mb-3 inline-flex rounded-lg border border-white/10 bg-white/5 p-2 text-accent">
                <FilePlus2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mb-2 text-lg font-semibold text-white">Manual add</h3>
              <p className="text-sm text-muted">
                Found a job somewhere else? Paste the link and a few details to track it too.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
