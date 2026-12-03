import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Logo } from '../brand/Logo'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { clearCredentials } from '../../features/auth/authSlice'
import { useLogoutMutation } from '../../api/authApi'

const LINKS = [
  { to: '/app', label: 'Dashboard' },
  { to: '/app/jobs', label: 'Job search' },
  { to: '/app/pipeline', label: 'Pipeline' },
  { to: '/app/saved-searches', label: 'Saved searches' },
  { to: '/app/settings', label: 'Settings' },
]

export function AppLayout() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.auth.user)
  const [logout] = useLogoutMutation()

  const handleLogout = async () => {
    await logout()
      .unwrap()
      .catch(() => {})
    dispatch(clearCredentials())
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-white/10">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <Logo />
          <div className="flex items-center gap-6 overflow-x-auto">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/app'}
                className={({ isActive }) =>
                  `text-sm font-medium whitespace-nowrap ${isActive ? 'text-white' : 'text-zinc-400 hover:text-white'}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <span className="hidden text-sm text-muted md:inline">{user?.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-sm font-medium text-zinc-300 hover:text-white"
            >
              Log out
            </button>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  )
}
