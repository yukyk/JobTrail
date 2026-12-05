import {
  combineReducers,
  configureStore,
  createListenerMiddleware,
  isAnyOf,
} from '@reduxjs/toolkit'
import authReducer, { clearCredentials, sessionExpired } from '../features/auth/authSlice'
import jobSearchReducer from '../features/jobSearch/jobSearchSlice'
import { authApi } from '../api/authApi'
import { appApi } from '../api/appApi'

const reducer = combineReducers({
  auth: authReducer,
  jobSearch: jobSearchReducer,
  [authApi.reducerPath]: authApi.reducer,
  [appApi.reducerPath]: appApi.reducer,
})

/** However a session ends, cached responses go with it, so the next user never sees them. */
const sessionEnd = createListenerMiddleware()
sessionEnd.startListening({
  matcher: isAnyOf(clearCredentials, sessionExpired),
  effect: (_action, { dispatch }) => {
    dispatch(authApi.util.resetApiState())
    dispatch(appApi.util.resetApiState())
  },
})

/** A factory so each test gets its own empty store. */
export const makeStore = () =>
  configureStore({
    reducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware()
        .prepend(sessionEnd.middleware)
        .concat(authApi.middleware, appApi.middleware),
  })

export const store = makeStore()

export type RootState = ReturnType<typeof reducer>
export type AppDispatch = typeof store.dispatch
