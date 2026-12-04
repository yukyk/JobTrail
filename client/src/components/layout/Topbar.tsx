import { Link, useLocation } from 'react-router-dom'
import { CircleHelp, Menu, PanelLeft, Search } from 'lucide-react'
import { NAV_LINKS } from './navLinks'

interface TopbarProps {
  onOpenMenu: () => void
  onToggleSidebar: () => void
  onStartTour: () => void
}

const iconButton = 'rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white'

export function Topbar({ onOpenMenu, onToggleSidebar, onStartTour }: TopbarProps) {
  const { pathname } = useLocation()
  const section = pathname.startsWith('/app/applications')
    ? 'Pipeline'
    : NAV_LINKS.findLast((l) => pathname === l.to || (l.to !== '/app' && pathname.startsWith(l.to)))
        ?.label

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        data-tour="menu"
        className={`${iconButton} lg:hidden`}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Toggle sidebar"
        className={`${iconButton} hidden lg:block`}
      >
        <PanelLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <p className="font-display text-sm font-semibold">{section}</p>
      <button
        type="button"
        onClick={onStartTour}
        aria-label="Take the tour"
        title="Take the tour"
        className={`${iconButton} ml-auto`}
      >
        <CircleHelp className="h-5 w-5" aria-hidden="true" />
      </button>
      <Link
        to="/app/jobs"
        className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-black hover:bg-accent/90"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        Search jobs
      </Link>
    </header>
  )
}
