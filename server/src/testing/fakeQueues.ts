import type { Reminders } from '../queues/reminders.js'

/** Stands in for the reminder queue in tests that do not need Redis. */
export function fakeReminders() {
  const calls: [string, Date | null][] = []
  const reminders: Reminders = {
    schedule: async (id, at) => {
      calls.push([id, at])
    },
    cancel: async (id) => {
      calls.push([id, null])
    },
  }
  return { ...reminders, calls }
}
