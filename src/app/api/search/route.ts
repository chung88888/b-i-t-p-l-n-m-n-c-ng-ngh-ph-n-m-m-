import { clientKey, rateLimit } from '../../../lib/rate-limit'
import { search } from '../../../services/search'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? ''
  if (query.length > 100) return Response.json({ error: 'Từ khóa quá dài.' }, { status: 400 })
  try {
    if (!await rateLimit(`search:${clientKey(request.headers)}`, 120, 60_000)) {
      return Response.json({ error: 'Bạn đang tìm kiếm quá nhanh.' }, { status: 429, headers: { 'Retry-After': '60' } })
    }
    return Response.json(await search(query.length === 1 ? '' : query), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('Forge search failed', error instanceof Error ? error.name : typeof error)
    return Response.json({ error: 'Tạm thời không tìm được sản phẩm.' }, { status: 500 })
  }
}
