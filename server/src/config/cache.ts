import type { Redis } from 'ioredis'

/** The few cache operations the app needs. Every call throws while Redis is down. */
export interface Cache {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlSeconds: number): Promise<void>
  setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean>
  increment(key: string, ttlSeconds: number): Promise<number>
  delete(key: string): Promise<void>
}

export function redisCache(redis: Redis): Cache {
  return {
    get: (key) => redis.get(key),
    async set(key, value, ttl) {
      await redis.set(key, value, 'EX', ttl)
    },
    async setIfAbsent(key, value, ttl) {
      return (await redis.set(key, value, 'EX', ttl, 'NX')) === 'OK'
    },
    async delete(key) {
      await redis.del(key)
    },
    async increment(key, ttl) {
      const count = await redis.incr(key)
      if (count === 1) await redis.expire(key, ttl)
      return count
    },
  }
}
