import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAppSelector } from '../../app/hooks'

/** Guards are only ever rendered once App.tsx has settled bootstrap, so status here is
 * always 'authenticated' or 'unauthenticated' — never 'idle'/'loading'. */
export function ProtectedRoute() {
  const status = useAppSelector((state) => state.auth.status)
  const location = useLocation()

  if (status !== 'authenticated') {
    return <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname)}`} replace />
  }
  return <Outlet />
}
