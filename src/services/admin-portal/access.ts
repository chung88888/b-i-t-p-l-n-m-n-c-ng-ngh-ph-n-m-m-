import { Prisma } from '@prisma/client'
import { redirect } from 'next/navigation'
import { ApiError } from '../../lib/api-error'
import { sessionProfile } from '../session'

export async function requireAdmin() {
  const user = await sessionProfile()
  if (!user) throw new ApiError(401, 'Vui lòng đăng nhập quản trị.')
  if (user.role !== 'ADMIN' || user.disabled) throw new ApiError(403, 'Tài khoản không có quyền quản trị.')
  return user
}

export async function adminPageUser() {
  try {
    return await requireAdmin()
  } catch (error) {
    if (error instanceof ApiError) redirect('/admin/login')
    throw error
  }
}

export const privateHeaders = { 'Cache-Control': 'private, no-store' }
export const adminJson = (data: unknown, status = 200) => Response.json(data, { status, headers: privateHeaders })

export function adminError(error: unknown) {
  if (error instanceof ApiError) return adminJson({ error: error.message }, error.status)
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') return adminJson({ error: 'Không tìm thấy dữ liệu.' }, 404)
    if (error.code === 'P2002') return adminJson({ error: 'Dữ liệu đã tồn tại.' }, 409)
    if (['P2003', 'P2034'].includes(error.code)) {
      return adminJson({ error: 'Dữ liệu đang được sử dụng hoặc vừa thay đổi.' }, 409)
    }
  }
  console.error('Admin API failed', error instanceof Error ? error.name : typeof error)
  return adminJson({ error: 'Có lỗi khi xử lý yêu cầu.' }, 500)
}

export async function adminBody(request: Request) {
  const url = new URL(request.url)
  const host = request.headers.get('host')
  const origins = [url.origin]
  if (host && URL.canParse(`${url.protocol}//${host}`)) origins.push(new URL(`${url.protocol}//${host}`).origin)
  if (process.env.AUTH_URL) origins.push(new URL(process.env.AUTH_URL).origin)
  if (process.env.NEXTAUTH_URL) origins.push(new URL(process.env.NEXTAUTH_URL).origin)
  const origin = request.headers.get('origin')
  if (!origin || !origins.includes(origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new ApiError(403, 'Nguồn yêu cầu không hợp lệ.')
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(415, 'Yêu cầu cần có định dạng JSON.')
  }
  const reader = request.body?.getReader()
  if (!reader) throw new ApiError(400, 'Thiếu dữ liệu yêu cầu.')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let body = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 256_000) {
        await reader.cancel()
        throw new ApiError(413, 'Dữ liệu gửi lên quá lớn.')
      }
      body += decoder.decode(value, { stream: true })
    }
    return JSON.parse(body + decoder.decode()) as unknown
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, 'JSON không hợp lệ.')
  } finally {
    reader.releaseLock()
  }
}
