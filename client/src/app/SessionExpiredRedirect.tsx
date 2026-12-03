import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from './hooks'
import { clearSessionExpired } from '../features/auth/authSlice'

/**
 * A base query can't call useNavigate itself, so baseQueryWithReauth just records a
 * `sessionExpiredReturnTo` path when a refresh fails; this component (mounted once near
 * the root, inside the Router) watches for that and performs the actual redirect.
 */
export function SessionExpiredRedirect() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const returnTo = useAppSelector((state) => state.auth.sessionExpiredReturnTo)

  useEffect(() => {
    if (!returnTo) return
    navigate(`/login?returnTo=${encodeURIComponent(returnTo)}`, { replace: true })
    dispatch(clearSessionExpired())
  }, [returnTo, navigate, dispatch])

  return null
}
