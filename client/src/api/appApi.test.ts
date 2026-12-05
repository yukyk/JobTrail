import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { makeStore } from '../app/store'
import { clearCredentials, setCredentials } from '../features/auth/authSlice'
import { pageReceived } from '../features/jobSearch/jobSearchSlice'
import * as db from '../mocks/db'
import { DEMO_USER_ID } from '../mocks/demoSeed'
import { server } from '../test/server'
import { appApi } from './appApi'

const API = import.meta.env.VITE_API_URL

function signedInStore() {
  const store = makeStore()
  store.dispatch(setCredentials({ accessToken: db.startSession(DEMO_USER_ID) }))
  return store
}

const loadAll = (store: ReturnType<typeof makeStore>) =>
  store.dispatch(appApi.endpoints.listAllApplications.initiate(undefined, { forceRefetch: true }))

const cached = (store: ReturnType<typeof makeStore>) =>
  appApi.endpoints.listAllApplications.select()(store.getState()).data

test('every page of applications is loaded, past the first 100', async () => {
  const store = signedInStore()
  for (let i = 0; i < 210; i += 1) {
    db.createApplication(DEMO_USER_ID, { title: `Role ${i}`, company: 'Sample Co' })
  }

  const { data } = await loadAll(store)

  expect(data).toHaveLength(db.listApplications(DEMO_USER_ID).length)
  expect(new Set(data?.map((a) => a.id)).size).toBe(data?.length)
})

test('a failed later page fails the whole list', async () => {
  const store = signedInStore()
  server.use(
    http.get(`${API}/applications`, ({ request }) =>
      new URL(request.url).searchParams.has('cursor')
        ? new HttpResponse(null, { status: 500 })
        : HttpResponse.json({ data: [], nextCursor: 'next' }),
    ),
  )

  const result = await loadAll(store)

  expect(result.isError).toBe(true)
  expect(result.data).toBeUndefined()
})

test('ending the session empties the cache and the kept search', async () => {
  const store = signedInStore()
  await loadAll(store)
  store.dispatch(
    pageReceived({
      filters: { q: 'x' },
      data: [],
      nextCursor: null,
      partial: false,
      append: false,
    }),
  )
  expect(cached(store)).toBeDefined()

  store.dispatch(clearCredentials())

  expect(cached(store)).toBeUndefined()
  expect(store.getState().jobSearch.loaded).toBe(false)
})

test('a failed refresh also empties the cache', async () => {
  const store = signedInStore()
  await loadAll(store)
  server.use(http.post(`${API}/auth/refresh`, () => new HttpResponse(null, { status: 401 })))
  store.dispatch(setCredentials({ accessToken: 'stale' }))

  await loadAll(store)

  expect(store.getState().auth.status).toBe('unauthenticated')
  expect(cached(store)).toBeUndefined()
})

test('saved search matches are loaded past the first page', async () => {
  const store = signedInStore()
  const match = (id: number) => ({ id: String(id) })
  server.use(
    http.get(`${API}/saved-searches/:id/matches`, ({ request }) =>
      new URL(request.url).searchParams.has('cursor')
        ? HttpResponse.json({ data: [match(2)], nextCursor: null })
        : HttpResponse.json({ data: [match(1)], nextCursor: 'next' }),
    ),
  )

  const { data } = await store.dispatch(appApi.endpoints.listMatches.initiate('any'))

  expect(data?.map((m) => m.id)).toEqual(['1', '2'])
})
