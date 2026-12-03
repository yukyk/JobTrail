import { useNavigate } from 'react-router-dom'
import { Button } from '../components/forms/Button'
import { Logo } from '../components/brand/Logo'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { clearCredentials } from '../features/auth/authSlice'
import { useLogoutMutation } from '../api/authApi'

/**
 * Minimal protected landing page — just enough to prove the guards and session work end
 * to end. The real dashboard, job search, and pipeline are Phase F4.
 */
export function AppHomePlaceholderPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.auth.user)
  const [logout, { isLoading }] = useLogoutMutation()

  const handleLogout = async () => {
    await logout()
      .unwrap()
      .catch(() => {})
    dispatch(clearCredentials())
    navigate('/', { replace: true })
  }

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-32 text-center">
      <div className="mb-6">
        <Logo />
      </div>
      <h1 className="font-display mb-3 text-2xl font-semibold">
        You&rsquo;re logged in{user ? ` as ${user.email}` : ''}
      </h1>
      <p className="mb-8 max-w-sm text-sm text-muted">
        The dashboard, job search, and application pipeline come in Phase F4.
      </p>
      <Button variant="secondary" fullWidth={false} onClick={handleLogout} isLoading={isLoading}>
        Log out
      </Button>
    </div>
  )
}
