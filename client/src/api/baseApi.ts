import {
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react'
import { clearCredentials, sessionExpired, setCredentials } from '../features/auth/authSlice'
import { refreshResponseSchema } from './contract'
import type { RootState } from '../app/store'

const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_URL,
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.accessToken
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return headers
  },
})

/**
 * Single-flight refresh: a plain module-level promise is enough for this one call site
 * (no need for a dependency like async-mutex). Concurrent 401s from multiple in-flight
 * queries all await the same in-progress refresh instead of each triggering their own.
 */
let refreshPromise: Promise<string | null> | null = null

async function requestRefresh(): Promise<string | null> {
  try {
    const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
    if (!response.ok) return null
    const parsed = refreshResponseSchema.safeParse(await response.json())
    return parsed.success ? parsed.data.accessToken : null
  } catch {
    return null
  }
}

/**
 * The only way the app refreshes. The server treats a reused refresh token as theft, so
 * calls must never overlap: one shared promise within a tab, and a Web Lock across tabs.
 */
export function refreshSession(): Promise<string | null> {
  refreshPromise ??= (
    navigator.locks ? navigator.locks.request('auth-refresh', requestRefresh) : requestRefresh()
  ).finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions)

  // A 401 from an auth endpoint is the answer itself (no session, wrong password), not an
  // expired access token, so it must not trigger a refresh or a "session expired" redirect.
  const url = typeof args === 'string' ? args : args.url

  if (result.error?.status === 401 && !url.startsWith('/auth/')) {
    const newAccessToken = await refreshSession()

    if (newAccessToken) {
      api.dispatch(setCredentials({ accessToken: newAccessToken }))
      result = await rawBaseQuery(args, api, extraOptions)
    } else {
      api.dispatch(clearCredentials())
      api.dispatch(sessionExpired({ returnTo: window.location.pathname }))
    }
  }

  return result
}
