import { z } from 'zod'

/** `SMTP_HOST=` in an env file means "not set", not an empty host. */
const optional = z.preprocess((value) => value || undefined, z.string().optional())

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive(),
    MONGODB_URI: z.string().min(1),
    REDIS_URL: z.string().min(1),
    CLIENT_ORIGIN: z.string().min(1),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
    JWT_ACCESS_SECRET: z.string().min(32, 'Use at least 32 characters'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
    COOKIE_DOMAIN: optional,
    SMTP_HOST: optional,
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: optional,
    SMTP_PASS: optional,
    MAIL_FROM: z.string().default('JobTrail <no-reply@jobtrail.local>'),
    ADZUNA_APP_ID: optional,
    ADZUNA_APP_KEY: optional,
    ADZUNA_MONTHLY_BUDGET: z.coerce.number().int().positive().default(800),
    SAVED_SEARCH_CRON: z.string().default('0 7 * * *'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.SMTP_HOST, {
    path: ['SMTP_HOST'],
    message: 'Required in production',
  })

export type Env = z.infer<typeof envSchema>

/** Fail at startup with a readable message rather than later with a confusing one. */
export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`)
    process.exit(1)
  }
  return parsed.data
}
