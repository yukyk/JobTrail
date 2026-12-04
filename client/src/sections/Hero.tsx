import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ShinyCtaButton } from '../components/effects/ShinyCtaButton'

export function Hero() {
  return (
    <section className="flex min-h-screen flex-col items-center justify-center px-6 pt-32 pb-20">
      <div className="mx-auto max-w-5xl text-center">
        <div
          className="animate-fade-up mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 backdrop-blur-md"
          style={{ animationDelay: '0.1s' }}
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
          <span className="font-display text-xs font-medium tracking-wide text-red-100/90">
            Open-source portfolio project
          </span>
        </div>

        <h1
          className="animate-fade-up font-display mb-8 text-6xl leading-[1.1] font-semibold tracking-tighter md:text-8xl"
          style={{ animationDelay: '0.2s' }}
        >
          <span className="block bg-gradient-to-b from-white via-white to-white/40 bg-clip-text text-transparent">
            Every application,
          </span>
          <span className="block bg-gradient-to-b from-white via-white to-white/40 bg-clip-text text-transparent">
            <span className="relative inline-block text-accent">
              tracked
              <svg
                className="absolute -bottom-2 left-0 h-3 w-full text-accent opacity-60"
                viewBox="0 0 100 10"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M0 5 Q 50 10 100 5" stroke="currentColor" strokeWidth="2" fill="none" />
              </svg>
            </span>{' '}
            in one place
          </span>
        </h1>

        <p
          className="animate-fade-up mx-auto mb-12 max-w-2xl text-xl leading-relaxed text-zinc-400 md:text-2xl"
          style={{ animationDelay: '0.3s' }}
        >
          JobTrail pulls openings from public job APIs, de-dupes them, and moves every application
          through a clear pipeline — saved, applied, interview, offer.
        </p>

        <div
          className="animate-fade-up flex flex-col items-center justify-center gap-6 md:flex-row"
          style={{ animationDelay: '0.4s' }}
        >
          <ShinyCtaButton to="/register">
            Get started
            <ArrowRight className="transition-transform group-hover:translate-x-1" />
          </ShinyCtaButton>

          <Link
            to="/login"
            className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-8 py-4 font-medium text-zinc-300 transition-all hover:bg-zinc-800 hover:text-white"
          >
            Log in
          </Link>
        </div>
      </div>
    </section>
  )
}
