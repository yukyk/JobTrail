import { beforeEach, expect, test } from 'vitest'
import { errorShapeSchema } from '../api/contract'
import * as db from './db'
import { DEMO_USER_ID } from './demoSeed'

let token: string

beforeEach(() => {
  token = db.startSession(DEMO_USER_ID)
})

function api(path: string, init: RequestInit = {}) {
  return fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
}

test('cursor pagination walks every application exactly once', async () => {
  const ids: string[] = []
  let cursor: string | null = null
  do {
    const query: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
    const page: { data: { id: string }[]; nextCursor: string | null } = await (
      await api(`/applications?limit=5${query}`)
    ).json()
    ids.push(...page.data.map((a) => a.id))
    cursor = page.nextCursor
  } while (cursor)

  expect(ids).toHaveLength(db.listApplications(DEMO_USER_ID).length)
  expect(new Set(ids).size).toBe(ids.length)
})

test('an invalid status change is rejected with the standard error shape', async () => {
  const saved = db.listApplications(DEMO_USER_ID, 'saved')[0]

  const response = await api(`/applications/${saved.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'offer' }),
  })

  expect(response.status).toBe(400)
  const body = errorShapeSchema.parse(await response.json())
  expect(body.error.code).toBe('INVALID_TRANSITION')
})
