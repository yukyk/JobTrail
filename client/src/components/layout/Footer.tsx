import { Logo } from '../brand/Logo'

/**
 * Minimal on purpose — the full multi-column footer (real nav links, socials) is F2.
 * Only renders things that are actually true right now: no placeholder "#" links.
 */
export function Footer() {
  return (
    <footer className="border-t border-zinc-900 bg-black px-6 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 text-center">
        <Logo size="lg" />
        <p className="max-w-md text-sm text-muted">
          A job search and application tracker, built as an open-source portfolio project.
        </p>
        <p className="text-xs text-muted">Job data from Adzuna, Remotive, and Arbeitnow.</p>
        <p className="text-[10px] uppercase tracking-widest text-muted">&copy; 2026 JobTrail</p>
      </div>
    </footer>
  )
}
