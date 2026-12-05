import { Link } from 'react-router-dom'
import { Logo } from '../brand/Logo'

const PRODUCT_LINKS = [
  { label: 'Sources', href: '#sources' },
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'FAQ', href: '#faq' },
]

/**
 * Only real, working links — no placeholder Blog/Careers/Legal/social rows. Those don't
 * exist yet, and the reference's "#" links for them would be dishonest to keep.
 */
export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-zinc-900 bg-black pt-16 pb-10">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="mb-4">
            <Logo size="lg" />
          </div>
          <p className="max-w-xs text-muted">
            A job search and application tracker, built as an open-source portfolio project.
          </p>
        </div>

        <div>
          <h3 className="mb-4 text-xs font-bold tracking-widest text-accent uppercase">Product</h3>
          <ul className="space-y-3 text-sm text-muted">
            {PRODUCT_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  to={{ pathname: '/', hash: link.href }}
                  className="transition-colors hover:text-white"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-xs font-bold tracking-widest text-accent uppercase">Project</h3>
          <ul className="space-y-3 text-sm text-muted">
            <li>
              <a
                href="https://github.com/yukyk/JobTrail"
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-white"
              >
                GitHub
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div
        className="pointer-events-none flex items-center justify-center py-10 opacity-20 select-none"
        aria-hidden="true"
      >
        <span className="text-stroke font-display text-[15vw] leading-none font-bold tracking-tighter">
          JOBTRAIL
        </span>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 border-t border-zinc-900 px-6 pt-8 text-[10px] tracking-widest text-muted uppercase md:flex-row">
        <p>&copy; 2026 JobTrail</p>
        <p>Job data from Adzuna, Remotive, and Arbeitnow.</p>
      </div>
    </footer>
  )
}
