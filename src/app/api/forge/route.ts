import { Prisma } from '@prisma/client'
import { ApiError } from '../../../lib/api-error'
import { clientKey, rateLimit } from '../../../lib/rate-limit'
import { runAction } from '../../../services/actions'
import { sessionProfile } from '../../../services/session'
import { getSnapshot } from '../../../services/snapshot'
import { forgeAction } from '../../../validators/forge'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) },
  })
}

function errorResponse(error: unknown) {
  if (error instanceof ApiError) return json({ error: error.message }, error.status)
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') return json({ error: 'Không tìm thấy dữ liệu.' }, 404)
    if (error.code === 'P2002') return json({ error: 'Dữ liệu đã tồn tại.' }, 409)
    if (error.code === 'P2003' || error.code === 'P2034') {
      return json({ error: 'Dữ liệu đang được sử dụng hoặc vừa thay đổi.' }, 409)
    }
  }
  console.error('Forge API failed', error instanceof Error ? error.name : typeof error)
  return json({ error: 'Đã xảy ra lỗi. Vui lòng thử lại.' }, 500)
}

export async function GET() {
  try {
    return json(await getSnapshot())
  } catch (error) {
    return errorResponse(error)
  }
}

const maxPayload = 256_000

async function readBody(request: Request): Promise<unknown> {
  const stream = request.body?.getReader()
  if (!stream) throw new ApiError(400, 'Thiếu dữ liệu yêu cầu.')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let body = ''
  let size = 0
  try {
    for (;;) {
      const chunk = await stream.read()
      if (chunk.done) break
      size += chunk.value.byteLength
      if (size > maxPayload) {
        await stream.cancel()
        throw new ApiError(413, 'Dữ liệu gửi lên quá lớn.')
      }
      body += decoder.decode(chunk.value, { stream: true })
    }
    return JSON.parse(body + decoder.decode())
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, 'JSON không hợp lệ.')
  } finally {
    stream.releaseLock()
  }
}

export async function POST(request: Request) {
  try {
    const origin = request.headers.get('origin')
    const requestUrl = new URL(request.url)
    const host = request.headers.get('host')
    const publicOrigin = host && URL.canParse(`${requestUrl.protocol}//${host}`)
      ? new URL(`${requestUrl.protocol}//${host}`).origin : requestUrl.origin
    const authOrigin = process.env.AUTH_URL ? new URL(process.env.AUTH_URL).origin : publicOrigin
    if (request.headers.get('sec-fetch-site') === 'cross-site' ||
      (origin && origin !== publicOrigin && origin !== authOrigin)) {
      throw new ApiError(403, 'Nguồn yêu cầu không hợp lệ.')
    }
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      throw new ApiError(415, 'Yêu cầu cần có định dạng JSON.')
    }
    const ip = clientKey(request.headers)
    if (!await rateLimit(`forge:ip:${ip}`, 240, 60_000)) {
      throw new ApiError(429, 'Quá nhiều yêu cầu. Vui lòng thử lại sau.')
    }
    const input = forgeAction.safeParse(await readBody(request))
    if (!input.success) throw new ApiError(400, 'Dữ liệu yêu cầu không hợp lệ.')
    const user = await sessionProfile()
    const action = input.data.action
    const limit = action === 'register' ? 5 : action === 'password' ? 8 : action === 'checkout' ? 15 : action === 'geocode' || action === 'trackSearch' ? 30 : 0
    if (limit && !await rateLimit(`forge:${action}:${user?.id ?? ip}`, limit, 60_000)) {
      throw new ApiError(429, 'Quá nhiều yêu cầu. Vui lòng thử lại sau.')
    }
    return json(await runAction(input.data, user))
  } catch (error) {
    return errorResponse(error)
  }
}
