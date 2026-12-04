import { combineReducers, configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import { authApi } from '../api/authApi'
import { appApi } from '../api/appApi'

const reducer = combineReducers({
  auth: authReducer,
  [authApi.reducerPath]: authApi.reducer,
  [appApi.reducerPath]: appApi.reducer,
})

/** A factory so each test gets its own empty store. */
export const makeStore = () =>
  configureStore({
    reducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(authApi.middleware, appApi.middleware),
  })

export const store = makeStore()

export type RootState = ReturnType<typeof reducer>
export type AppDispatch = typeof store.dispatch
