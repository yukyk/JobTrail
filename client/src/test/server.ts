import { setupServer } from 'msw/node'
import { handlers } from '../mocks/handlers'

/** The same handlers the browser mock uses, so tests exercise the same contract. */
export const server = setupServer(...handlers)
