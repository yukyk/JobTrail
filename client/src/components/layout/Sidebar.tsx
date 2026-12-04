import { NavLink } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { ALL_APPLICATIONS, useListApplicationsQuery } from '../../api/appApi'
import { useAppSelector } from '../../app/hooks'
import { isClosed } from '../../lib/analytics'
import { PRODUCT_NAME } from '../../lib/brand'
import { initials } from '../../lib/initials'
import { NAV_LINKS } from './navLinks'

interface SidebarProps {
  collapsed?: boolean
  onNavigate?: () => void
  onLogout: () => void
}

export function Sidebar({ collapsed = false, onNavigate, onLogout }: SidebarProps) {
  const user = useAppSelector((state) => state.auth.user)
  const { data } = useListApplicationsQuery(ALL_APPLICATIONS)
  const activeCount = data?.data.filter((a) => !isClosed(a.status)).length ?? 0
  const label = collapsed ? 'sr-only' : ''

  return (
    <div className="flex h-full flex-col gap-6 p-3">
      <div className="flex items-center gap-3 px-3 pt-2">
        <span className="h-5 w-5 shrink-0 rotate-45 rounded-sm bg-accent" aria-hidden="true" />
        <span className={`font-display text-lg font-bold tracking-tight ${label}`}>
          {PRODUCT_NAME}
        </span>
      </div>

      <nav aria-label="Main" data-tour="nav" className="flex flex-col gap-1">
        {NAV_LINKS.map(({ to, label: text, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/app'}
            onClick={onNavigate}
            title={collapsed ? text : undefined}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-accent/10 text-white before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded before:bg-accent'
                  : 'text-muted hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={label}>{text}</span>
            {to === '/app/pipeline' && activeCount > 0 && !collapsed && (
              <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-xs text-zinc-300">
                {activeCount}
                <span className="sr-only"> active applications</span>
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto space-y-3">
        {import.meta.env.VITE_USE_MOCKS === 'true' && !collapsed && (
          <p className="rounded-lg border border-border px-3 py-2 text-xs text-muted">
            Mock API · sample data
          </p>
        )}
        <div className="flex items-center gap-3 border-t border-border px-1 pt-3">
          {!collapsed && (
            <>
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-black"
                aria-hidden="true"
              >
                {initials(user?.name ?? '')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user?.name}</p>
                <p className="truncate text-xs text-muted">{user?.email}</p>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
