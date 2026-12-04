import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './test/renderApp'

test('a logged-out visitor stays on the landing page', async () => {
  const { store } = renderApp('/')

  await waitFor(() => expect(store.getState().auth.status).toBe('unauthenticated'))
  expect(store.getState().auth.sessionExpiredReturnTo).toBeNull()
  await screen.findByRole('heading', { level: 1 }, { timeout: 10000 })
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
}, 30000)
