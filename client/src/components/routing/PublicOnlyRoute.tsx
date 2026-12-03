import { Navigate, Outlet } from 'react-router-dom'
import { useAppSelector } from '../../app/hooks'

/** Keeps an already-logged-in user from seeing /login, /register, /forgot-password again. */
export function PublicOnlyRoute() {
  const status = useAppSelector((state) => state.auth.status)

  if (status === 'authenticated') {
    return <Navigate to="/app" replace />
  }
  return <Outlet />
}
