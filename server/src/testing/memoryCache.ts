import type { Cache } from '../config/cache.js'

/** In-memory stand-in for Redis in tests. Expiry is ignored. */
export function memoryCache(): Cache {
  const store = new Map<string, string>()
  return {
    get: async (key) => store.get(key) ?? null,
    set: async (key, value) => {
      store.set(key, value)
    },
    setIfAbsent: async (key, value) => {
      if (store.has(key)) return false
      store.set(key, value)
      return true
    },
    delete: async (key) => {
      store.delete(key)
    },
    increment: async (key) => {
      const next = Number(store.get(key) ?? 0) + 1
      store.set(key, String(next))
      return next
    },
  }
}
