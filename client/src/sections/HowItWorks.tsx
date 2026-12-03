import { Reveal } from '../components/effects/Reveal'
import { HOW_IT_WORKS_STEPS } from '../lib/landingContent'

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-28 border-t border-white/5 px-6 py-24"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto mb-16 max-w-2xl text-center">
          <h2
            id="how-it-works-heading"
            className="font-display mb-4 text-3xl font-semibold tracking-tight md:text-4xl"
          >
            How it works
          </h2>
        </Reveal>

        <ol className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((step, index) => (
            <Reveal key={step.title}>
              <li className="h-full list-none rounded-xl border border-white/10 bg-white/[0.02] p-6">
                <span className="font-display mb-4 block text-sm font-bold text-accent-text">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="font-display mb-2 text-lg font-semibold text-white">
                  {step.title}
                </h3>
                <p className="text-sm text-muted">{step.description}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
