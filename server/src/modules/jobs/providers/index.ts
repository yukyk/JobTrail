import type { Cache } from '../../../config/cache.js'
import type { Env } from '../../../config/env.js'
import { adzuna } from './adzuna.js'
import { arbeitnow } from './arbeitnow.js'
import { remotive } from './remotive.js'
import type { JobProvider } from './types.js'

export function createProviders(env: Env, cache: Cache): JobProvider[] {
  const providers: JobProvider[] = [remotive, arbeitnow]
  // Adzuna needs free keys; without them it is simply not offered.
  if (env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY) {
    const config = {
      appId: env.ADZUNA_APP_ID,
      appKey: env.ADZUNA_APP_KEY,
      monthlyBudget: env.ADZUNA_MONTHLY_BUDGET,
    }
    providers.push(adzuna(config, cache))
  }
  return providers
}
