import { createHash } from 'node:crypto'
import { z } from 'zod'
import { ApiError } from '../lib/api-error'
import { db } from '../lib/db'
import type { ActionInput } from '../validators/forge'

const providerResult = z.object({
  lat: z.string().trim().min(1).transform(Number).pipe(z.number().min(-90).max(90)),
  lon: z.string().trim().min(1).transform(Number).pipe(z.number().min(-180).max(180)),
  display_name: z.string().max(1000),
  address: z.object({
    city: z.string().optional(), province: z.string().optional(), state: z.string().optional(),
    suburb: z.string().optional(), quarter: z.string().optional(), village: z.string().optional(),
  }).optional(),
})

function provider() {
  const endpoint = process.env.FORGE_GEOCODE_URL?.trim()
  if (!endpoint || !URL.canParse(endpoint)) return null
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || url.username || url.password ||
      url.hostname.toLowerCase().replace(/\.$/, '') === 'nominatim.openstreetmap.org') return null
  return url
}

export function geocodingEnabled() { return !!provider() }

export async function geocode(input: ActionInput<'geocode'>['input']) {
  const endpoint = provider()
  if (!endpoint) throw new ApiError(503, 'Tìm địa chỉ chưa khả dụng. Bạn có thể nhập địa chỉ thủ công.')
  const query: Record<string, string> = input.kind === 'search' ? { q: input.query, limit: '5', countrycodes: 'vn' }
    : { lat: input.latitude.toFixed(5), lon: input.longitude.toFixed(5), zoom: '16' }
  const url = new URL(endpoint)
  url.pathname = url.pathname.replace(/\/$/, '') + '/' + input.kind
  url.search = new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'vi', ...query }).toString()
  const key = createHash('sha256').update(url.toString()).digest('hex')

  return db.$transaction(async tx => {
    const cached = await tx.geocodeCache.findUnique({ where: { key, expiresAt: { gt: new Date() } } })
    if (cached) return cached.results

    const [lease] = await tx.$queryRaw<{ acquired: boolean }[]>`SELECT pg_try_advisory_xact_lock(742319981) AS acquired`
    if (!lease.acquired) throw new ApiError(429, 'Bản đồ đang xử lý một yêu cầu. Vui lòng thử lại sau.')
    const [slot] = await tx.$queryRaw<{ key: string }[]>`
      INSERT INTO "RateLimit" ("key", "windowStart", "count", "updatedAt")
      VALUES ('forge-geocoding-global', clock_timestamp(), 1, clock_timestamp())
      ON CONFLICT ("key") DO UPDATE SET "windowStart" = clock_timestamp(), "updatedAt" = clock_timestamp()
      WHERE "RateLimit"."windowStart" <= clock_timestamp() - interval '1 second'
      RETURNING "key"`
    if (!slot) throw new ApiError(429, 'Bản đồ đang xử lý một yêu cầu. Vui lòng thử lại sau.')

    // Return an error marker so the shared attempt timestamp still commits on provider failure.
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'GundamForge-Address/2.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(4000), cache: 'no-store', redirect: 'error',
      })
      if (!response.ok) return null
      const data: unknown = await response.json()
      const list = Array.isArray(data) ? data.slice(0, 5) : [data]
      const results = list.flatMap(raw => {
        const result = providerResult.safeParse(raw)
        if (!result.success) return []
        const { lat, lon, display_name, address } = result.data
        return [{
          latitude: Number(lat), longitude: Number(lon), label: display_name,
          city: address?.city || address?.province || address?.state || '',
          ward: address?.quarter || address?.suburb || address?.village || '',
        }]
      })
      const expiresAt = new Date(Date.now() + 86_400_000)
      await tx.geocodeCache.upsert({
        where: { key }, create: { key, results, expiresAt }, update: { results, expiresAt },
      })
      return results
    } catch {
      return null
    }
  }, { timeout: 7000 }).then(result => {
    if (!result) throw new ApiError(503, 'Không tải được địa chỉ từ bản đồ. Bạn có thể nhập thủ công.')
    return result
  })
}
