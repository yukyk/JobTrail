import { ChevronDown } from 'lucide-react'
import { Reveal } from '../components/effects/Reveal'
import { FAQS } from '../lib/landingContent'

/**
 * Native <details>/<summary> accordion — keyboard and screen-reader support come for
 * free from the browser, no extra JS or dependency needed.
 */
export function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-28 border-t border-white/5 px-6 py-24"
    >
      <div className="mx-auto max-w-3xl">
        <Reveal className="mb-16 text-center">
          <h2
            id="faq-heading"
            className="font-display mb-4 text-3xl font-semibold tracking-tight md:text-4xl"
          >
            Frequently asked
          </h2>
        </Reveal>

        <div className="space-y-4">
          {FAQS.map((faq) => (
            <Reveal key={faq.question}>
              <details className="group rounded-xl border border-white/10 bg-white/[0.02] p-6 open:border-white/20">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-semibold text-white [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-4 text-sm text-muted">{faq.answer}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
