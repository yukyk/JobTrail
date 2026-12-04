import { useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { useAppDispatch } from '../../app/hooks'
import { clearCredentials } from '../../features/auth/authSlice'
import { useLogoutMutation } from '../../api/authApi'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { Tour } from '../tour/Tour'
import { TOUR_STORAGE_KEY } from '../tour/tourSteps'

export function AppLayout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [logout] = useLogoutMutation()
  const [collapsed, setCollapsed] = useState(false)
  // A native modal <dialog> gives focus trapping, Esc to close and focus return for free.
  const drawer = useRef<HTMLDialogElement>(null)
  const closeDrawer = () => drawer.current?.close()
  // Only a "seen it" UI preference goes in localStorage, never anything auth related.
  // Auto-start only from the dashboard, so a deep link is never redirected by the tour.
  const { pathname } = useLocation()
  const [tourOpen, setTourOpen] = useState(
    () => pathname === '/app' && !localStorage.getItem(TOUR_STORAGE_KEY),
  )
  const closeTour = () => {
    localStorage.setItem(TOUR_STORAGE_KEY, '1')
    setTourOpen(false)
  }

  const handleLogout = async () => {
    await logout()
      .unwrap()
      .catch(() => {})
    dispatch(clearCredentials())
    navigate('/', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-bg text-white">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-border bg-surface motion-safe:transition-[width] lg:block ${
          collapsed ? 'w-18' : 'w-64'
        }`}
      >
        <Sidebar collapsed={collapsed} onLogout={handleLogout} />
      </aside>

      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={(e) => e.target === e.currentTarget && closeDrawer()}
        className="drawer fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 border-r border-border bg-surface text-white backdrop:bg-black/70"
      >
        <button
          type="button"
          onClick={closeDrawer}
          aria-label="Close menu"
          className="absolute top-4 right-3 rounded-lg p-2 text-muted hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        <Sidebar onNavigate={closeDrawer} onLogout={handleLogout} />
      </dialog>

      <div className="min-w-0 flex-1">
        <Topbar
          onOpenMenu={() => drawer.current?.showModal()}
          onToggleSidebar={() => setCollapsed((c) => !c)}
          onStartTour={() => setTourOpen(true)}
        />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Outlet />
        </main>
      </div>

      {tourOpen && <Tour onClose={closeTour} />}
    </div>
  )
}
