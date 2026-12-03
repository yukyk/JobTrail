import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Me } from '../../api/contract'

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated'

interface AuthState {
  /** In memory only — never persisted to localStorage/sessionStorage, per CLAUDE.md. */
  accessToken: string | null
  user: Me | null
  status: AuthStatus
  /** Set by baseQueryWithReauth when a refresh fails; watched by SessionExpiredRedirect. */
  sessionExpiredReturnTo: string | null
}

const initialState: AuthState = {
  accessToken: null,
  user: null,
  status: 'idle',
  sessionExpiredReturnTo: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setStatus(state, action: PayloadAction<AuthStatus>) {
      state.status = action.payload
    },
    setCredentials(state, action: PayloadAction<{ accessToken: string; user?: Me }>) {
      state.accessToken = action.payload.accessToken
      if (action.payload.user) state.user = action.payload.user
      state.status = 'authenticated'
    },
    setUser(state, action: PayloadAction<Me>) {
      state.user = action.payload
    },
    clearCredentials(state) {
      state.accessToken = null
      state.user = null
      state.status = 'unauthenticated'
    },
    sessionExpired(state, action: PayloadAction<{ returnTo: string }>) {
      state.accessToken = null
      state.user = null
      state.status = 'unauthenticated'
      state.sessionExpiredReturnTo = action.payload.returnTo
    },
    clearSessionExpired(state) {
      state.sessionExpiredReturnTo = null
    },
  },
})

export const {
  setStatus,
  setCredentials,
  setUser,
  clearCredentials,
  sessionExpired,
  clearSessionExpired,
} = authSlice.actions
export default authSlice.reducer
