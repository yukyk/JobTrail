import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { TOUR_STORAGE_KEY } from './components/tour/tourSteps'
import { renderApp } from './test/renderApp'

const wait = { timeout: 10000 }

test('log in, search for a job and save it to the pipeline', async () => {
  localStorage.setItem(TOUR_STORAGE_KEY, '1')
  const { user } = renderApp('/login')

  await user.type(await screen.findByLabelText('Email', {}, wait), 'demo@jobtrail.dev')
  await user.type(screen.getByLabelText('Password'), 'Demo1234')
  await user.click(screen.getByRole('button', { name: /log in|sign in/i }))

  expect(await screen.findByRole('heading', { name: 'Dashboard' }, wait)).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Search jobs' }))

  const [save] = await screen.findAllByRole('button', { name: 'Save to pipeline' }, wait)
  await user.click(save)

  expect(await screen.findByRole('button', { name: 'In pipeline' }, wait)).toBeDisabled()
}, 30000)
