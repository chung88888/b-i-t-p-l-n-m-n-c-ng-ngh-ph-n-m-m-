import { createHash } from 'node:crypto'
import { db } from './db'

export function clientKey(headers: Headers) {
  return headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'local'
}

export async function rateLimit(key: string, limit: number, windowMs: number) {
  const digest = createHash('sha256').update(key).digest('hex')
  const now = new Date()
  const threshold = new Date(now.getTime() - windowMs)
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count", "updatedAt")
    VALUES (${digest}, ${now}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE
    SET "count" = CASE WHEN "RateLimit"."windowStart" <= ${threshold} THEN 1
      ELSE LEAST("RateLimit"."count" + 1, ${limit + 1}) END,
        "windowStart" = CASE WHEN "RateLimit"."windowStart" <= ${threshold} THEN ${now}
      ELSE "RateLimit"."windowStart" END,
        "updatedAt" = ${now}
    RETURNING "count"`
  return row.count <= limit
}
