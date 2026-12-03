import { ArrowRight } from 'lucide-react'
import { Reveal } from '../components/effects/Reveal'
import { ShinyCtaButton } from '../components/effects/ShinyCtaButton'

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="border-t border-white/5 bg-zinc-950/40 px-6 py-24 text-center"
    >
      <Reveal className="mx-auto max-w-2xl">
        <h2
          id="final-cta-heading"
          className="font-display mb-6 text-4xl font-bold tracking-tighter md:text-6xl"
        >
          Ready to <span className="text-accent">get started?</span>
        </h2>
        <p className="mb-10 text-lg text-muted">
          Create an account and start tracking your job search in one place.
        </p>
        <ShinyCtaButton to="/register">
          Get started
          <ArrowRight className="transition-transform group-hover:translate-x-1" />
        </ShinyCtaButton>
      </Reveal>
    </section>
  )
}
