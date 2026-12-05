import { expect, test } from 'vitest'
import { isOverdue } from './format'

test('a follow-up is overdue only after its day has passed locally', () => {
  const startOfDay = new Date(2026, 11, 5, 0, 0)
  const endOfDay = new Date(2026, 11, 5, 23, 59)

  for (const now of [startOfDay, endOfDay]) {
    expect(isOverdue('2026-12-04T00:00:00.000Z', now)).toBe(true)
    expect(isOverdue('2026-12-05T00:00:00.000Z', now)).toBe(false)
    expect(isOverdue('2026-12-05', now)).toBe(false)
    expect(isOverdue('2026-12-06T00:00:00.000Z', now)).toBe(false)
  }
})
