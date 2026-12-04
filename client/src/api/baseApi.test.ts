import { http, HttpResponse } from 'msw'
import { beforeEach, expect, test } from 'vitest'
import { makeStore } from '../app/store'
import { setCredentials } from '../features/auth/authSlice'
import * as db from '../mocks/db'
import { DEMO_USER_ID } from '../mocks/demoSeed'
import { server } from '../test/server'
import { appApi } from './appApi'

const REFRESH = `${import.meta.env.VITE_API_URL}/auth/refresh`

function storeWithStaleToken() {
  const store = makeStore()
  store.dispatch(setCredentials({ accessToken: 'stale' }))
  return store
}

beforeEach(() => {
  db.startSession(DEMO_USER_ID)
})

test('concurrent 401s share one refresh and both retry', async () => {
  let refreshCalls = 0
  server.use(
    http.post(REFRESH, () => {
      refreshCalls += 1
      return HttpResponse.json({ accessToken: db.rotateSession() })
    }),
  )
  const store = storeWithStaleToken()

  const [summary, searches] = await Promise.all([
    store.dispatch(appApi.endpoints.getApplicationsSummary.initiate()),
    store.dispatch(appApi.endpoints.listSavedSearches.initiate()),
  ])

  expect(refreshCalls).toBe(1)
  expect(summary.isSuccess).toBe(true)
  expect(searches.isSuccess).toBe(true)
})

test('a failed refresh logs out and remembers where to return', async () => {
  server.use(http.post(REFRESH, () => new HttpResponse(null, { status: 401 })))
  window.history.pushState({}, '', '/app/pipeline')
  const store = storeWithStaleToken()

  await store.dispatch(appApi.endpoints.getApplicationsSummary.initiate())

  expect(store.getState().auth.accessToken).toBeNull()
  expect(store.getState().auth.status).toBe('unauthenticated')
  expect(store.getState().auth.sessionExpiredReturnTo).toBe('/app/pipeline')
})
