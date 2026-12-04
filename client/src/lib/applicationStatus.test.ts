import { expect, test } from 'vitest'
import { ALLOWED_TRANSITIONS, APPLICATION_STATUSES } from './applicationStatus'

test('stages move forward only', () => {
  expect(ALLOWED_TRANSITIONS.saved).toContain('applied')
  expect(ALLOWED_TRANSITIONS.saved).not.toContain('offer')
  expect(ALLOWED_TRANSITIONS.interview).not.toContain('applied')
})

test('any open application can be closed, and closed ones are final', () => {
  for (const status of APPLICATION_STATUSES) {
    if (status === 'rejected' || status === 'withdrawn') {
      expect(ALLOWED_TRANSITIONS[status]).toEqual([])
    } else {
      expect(ALLOWED_TRANSITIONS[status]).toEqual(expect.arrayContaining(['rejected', 'withdrawn']))
    }
  }
})
