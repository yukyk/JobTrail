import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { Logo } from '../brand/Logo'
import { ShinyCtaButton } from '../effects/ShinyCtaButton'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { clearCredentials } from '../../features/auth/authSlice'
import { useLogoutMutation } from '../../api/authApi'

/**
 * Section anchors land content in F2 — they render now so the nav looks complete for
 * the hero review, and simply do nothing until those sections exist.
 */
const SECTION_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Sources', href: '#sources' },
  { label: 'FAQ', href: '#faq' },
]

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const menuId = useId()

  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const isAuthenticated = useAppSelector((state) => state.auth.status === 'authenticated')
  const user = useAppSelector((state) => state.auth.user)
  const [logout] = useLogoutMutation()

  const handleLogout = async () => {
    setMobileMenuOpen(false)
    await logout()
      .unwrap()
      .catch(() => {})
    dispatch(clearCredentials())
    navigate('/', { replace: true })
  }

  return (
    <header className="fixed top-0 left-0 z-50 w-full px-4 pt-6">
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-white/10 bg-black/60 px-6 py-3 shadow-2xl backdrop-blur-xl"
      >
        <Logo />

        <div className="hidden items-center gap-8 md:flex">
          {SECTION_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-zinc-400 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-4">
          {isAuthenticated ? (
            <>
              <Link
                to="/app"
                className="hidden text-sm font-medium text-zinc-300 hover:text-white md:block"
              >
                {user?.name ?? 'My account'}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden rounded-full border border-white/10 bg-white/5 px-5 py-2 text-xs font-bold tracking-wider text-white uppercase hover:bg-white/10 md:block"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden text-sm font-medium text-zinc-300 hover:text-white md:block"
              >
                Log in
              </Link>
              <ShinyCtaButton to="/register" size="sm" className="hidden md:inline-flex">
                Get started
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </ShinyCtaButton>
            </>
          )}

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-full border border-white/10 p-2 text-white md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls={menuId}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div
          id={menuId}
          className="mx-auto mt-2 flex max-w-5xl flex-col gap-4 rounded-2xl border border-white/10 bg-black/90 p-6 backdrop-blur-xl md:hidden"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setMobileMenuOpen(false)
          }}
        >
          {SECTION_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-zinc-300 hover:text-white"
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <hr className="border-white/10" />
          {isAuthenticated ? (
            <>
              <Link
                to="/app"
                className="text-sm font-medium text-zinc-300 hover:text-white"
                onClick={() => setMobileMenuOpen(false)}
              >
                {user?.name ?? 'My account'}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="text-left text-sm font-medium text-zinc-300 hover:text-white"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-zinc-300 hover:text-white"
                onClick={() => setMobileMenuOpen(false)}
              >
                Log in
              </Link>
              <ShinyCtaButton to="/register" size="sm" onClick={() => setMobileMenuOpen(false)}>
                Get started
                <ArrowRight className="h-3 w-3" />
              </ShinyCtaButton>
            </>
          )}
        </div>
      )}
    </header>
  )
}
