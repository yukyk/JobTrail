import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { beforeEach, expect, test, vi } from 'vitest'
import { TOUR_STORAGE_KEY } from './components/tour/tourSteps'
import * as db from './mocks/db'
import { DEMO_USER_ID } from './mocks/demoSeed'
import { renderApp } from './test/renderApp'
import { server } from './test/server'

const API = import.meta.env.VITE_API_URL
const wait = { timeout: 10000 }
const slow = 30000

/** Records "METHOD /path" for every request the test makes. */
let requests: string[] = []
server.events.on('request:start', ({ request }) => {
  requests.push(`${request.method} ${new URL(request.url).pathname.replace('/api/v1', '')}`)
})
const count = (entry: string) => requests.filter((r) => r === entry).length

function signedInAt(path: string) {
  db.startSession(DEMO_USER_ID)
  return renderApp(path)
}

beforeEach(() => {
  db.endSession()
  localStorage.setItem(TOUR_STORAGE_KEY, '1')
  requests = []
})

test(
  'a second user never sees the first user’s data',
  async () => {
    db.createUser('Second User', 'second@example.com', 'Password123')
    const { user } = signedInAt('/app')
    expect((await screen.findAllByText('Nimbus Labs', {}, wait)).length).toBeGreaterThan(0)

    requests = []
    await user.click(screen.getAllByRole('button', { name: 'Log out' })[0])
    await user.click((await screen.findAllByRole('link', { name: 'Log in' }, wait))[0])
    // Emptying the cache must not make the closing screens fetch again.
    expect(requests).toEqual(['POST /auth/logout'])

    await user.type(await screen.findByLabelText('Email', {}, wait), 'second@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Nothing tracked yet', {}, wait)).toBeInTheDocument()
    expect(screen.queryByText('Nimbus Labs')).not.toBeInTheDocument()
  },
  slow,
)

test(
  'a saved search cannot be submitted twice',
  async () => {
    server.use(
      http.post(`${API}/saved-searches`, async () => {
        await delay(300)
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    const { user } = signedInAt('/app/saved-searches')
    await user.type(await screen.findByLabelText('Name', {}, wait), 'Node')
    await user.type(screen.getByLabelText('Keywords'), 'node')

    const submit = screen.getByRole('button', { name: 'Create saved search' })
    await user.click(submit)
    expect(submit).toBeDisabled()
    await user.click(submit)

    await waitFor(() => expect(submit).toBeEnabled(), wait)
    expect(count('POST /saved-searches')).toBe(1)
  },
  slow,
)

test(
  'editing can be cancelled, and deleting asks first and reports failure',
  async () => {
    const { user } = signedInAt('/app/saved-searches')
    await screen.findByRole('heading', { name: 'React roles' }, wait)

    await user.click(screen.getAllByRole('button', { name: 'Edit' })[0])
    expect(screen.getByLabelText('Name')).not.toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('Name')).toHaveValue('')

    await user.click(screen.getAllByRole('button', { name: 'Delete' })[0])
    const confirm = screen.getByRole('group', { name: /confirm deleting/i })
    await user.click(within(confirm).getByRole('button', { name: 'Keep' }))
    expect(requests.some((r) => r.startsWith('DELETE'))).toBe(false)

    server.use(
      http.delete(`${API}/saved-searches/:id`, () => new HttpResponse(null, { status: 500 })),
    )
    await user.click(screen.getAllByRole('button', { name: 'Delete' })[0])
    const again = screen.getByRole('group', { name: /confirm deleting/i })
    await user.click(within(again).getByRole('button', { name: 'Delete' }))

    expect(await within(again).findByRole('alert', {}, wait)).toHaveTextContent(/could not delete/i)
  },
  slow,
)

test(
  'a follow-up date that fails to save says so and keeps the date',
  async () => {
    server.use(http.patch(`${API}/applications/:id`, () => new HttpResponse(null, { status: 500 })))
    const { user } = signedInAt('/app/applications/demo-app-0')
    const date = await screen.findByLabelText('Follow-up date', {}, wait)

    fireEvent.change(date, { target: { value: '2027-01-15' } })
    await user.click(screen.getByRole('button', { name: 'Save date' }))

    expect(await screen.findByRole('alert', {}, wait)).toHaveTextContent(/could not save the date/i)
    expect(date).toHaveValue('2027-01-15')
  },
  slow,
)

test(
  'search results are still there after viewing a job',
  async () => {
    const { user } = signedInAt('/app/jobs')
    await user.click(await screen.findByRole('button', { name: 'Load more' }, wait))
    await screen.findByText('Showing 12 jobs', {}, wait)
    await user.type(screen.getByLabelText('Keywords'), 'Engineer')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    const summary = await screen.findByText('Showing 7 jobs', {}, wait)
    expect(summary).toBeInTheDocument()
    const searches = count('GET /jobs/search')

    await user.click(screen.getByRole('link', { name: 'Frontend Engineer' }))
    await user.click(await screen.findByRole('link', { name: 'Back to search' }, wait))

    expect(await screen.findByText('Showing 7 jobs', {}, wait)).toBeInTheDocument()
    expect(screen.getByLabelText('Keywords')).toHaveValue('Engineer')
    expect(count('GET /jobs/search')).toBe(searches)
  },
  slow,
)

test(
  'section links work from the login page',
  async () => {
    const scrolled: string[] = []
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this.id)
    })
    const { user } = renderApp('/login')
    await screen.findByLabelText('Password', {}, wait)

    await user.click(screen.getAllByRole('link', { name: 'FAQ' })[0])

    await waitFor(() => expect(scrolled).toContain('faq'), wait)
  },
  slow,
)

test(
  'an application can be deleted after confirming',
  async () => {
    const { user } = signedInAt('/app/applications/demo-app-0')
    await user.click(await screen.findByRole('button', { name: 'Delete application' }, wait))
    expect(requests.some((r) => r.startsWith('DELETE'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('heading', { name: 'Pipeline' }, wait)).toBeInTheDocument()
    expect(screen.queryByText('Application not found')).not.toBeInTheDocument()
    expect(db.findApplicationById('demo-app-0', DEMO_USER_ID)).toBeNull()
  },
  slow,
)

test(
  'a saved search match opens the job',
  async () => {
    const { user } = signedInAt('/app/saved-searches')
    const [match] = await screen.findAllByRole('link', { name: /React Developer ·/ }, wait)

    await user.click(match)

    expect(await screen.findByRole('link', { name: 'Back to search' }, wait)).toBeInTheDocument()
  },
  slow,
)
