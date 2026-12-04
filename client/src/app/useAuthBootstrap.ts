import { useEffect } from 'react'
import { useAppDispatch } from './hooks'
import { useLazyGetMeQuery } from '../api/authApi'
import { refreshSession } from '../api/baseApi'
import { clearCredentials, setCredentials, setStatus, setUser } from '../features/auth/authSlice'

/**
 * Runs once on app load: calls POST /auth/refresh to silently restore a session from
 * the (real, httpOnly in production) refresh cookie. Never shows the login page while
 * this is in flight — App.tsx gates all routes behind status settling.
 */
export function useAuthBootstrap() {
  const dispatch = useAppDispatch()
  const [getMe] = useLazyGetMeQuery()

  useEffect(() => {
    let isMounted = true

    async function bootstrap() {
      dispatch(setStatus('loading'))
      try {
        const accessToken = await refreshSession()
        if (!isMounted) return
        if (!accessToken) {
          dispatch(clearCredentials())
          return
        }
        dispatch(setCredentials({ accessToken }))
        const me = await getMe().unwrap()
        if (isMounted) dispatch(setUser(me))
      } catch {
        // Expected when there's no existing session — not an error state to surface.
        if (isMounted) dispatch(clearCredentials())
      }
    }

    bootstrap()
    return () => {
      isMounted = false
    }
    // Intentionally run exactly once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
