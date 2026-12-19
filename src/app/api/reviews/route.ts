import { ApiError } from '../../../lib/api-error'
import { db } from '../../../lib/db'
import { rateLimit } from '../../../lib/rate-limit'
import { assertReviewEligibility, saveReview } from '../../../services/account'
import { requireSameOrigin } from '../../../services/commerce-request'
import { encodeReviewPhoto, maxReviewPhoto } from '../../../services/review-photo'
import { sessionProfile } from '../../../services/session'
import { forgeAction } from '../../../validators/forge'

export const runtime = 'nodejs'

const maxMultipart = maxReviewPhoto + 16 * 1024

function feedback(message: string, status: number) {
  return Response.json({ error: message }, {
    status, headers: { 'Cache-Control': 'no-store', ...(status === 429 && { 'Retry-After': '60' }) },
  })
}

async function readForm(request: Request) {
  const type = request.headers.get('content-type')
  if (type?.split(';')[0].trim().toLowerCase() !== 'multipart/form-data') {
    throw new ApiError(415, 'Yêu cầu cần có định dạng multipart/form-data.')
  }
  if (Number(request.headers.get('content-length')) > maxMultipart) {
    throw new ApiError(413, 'Dữ liệu ảnh vượt giới hạn dung lượng.')
  }
  const reader = request.body?.getReader()
  if (!reader) throw new ApiError(400, 'Thiếu dữ liệu yêu cầu.')
  const chunks: Uint8Array<ArrayBufferLike>[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxMultipart) {
        await reader.cancel()
        throw new ApiError(413, 'Dữ liệu ảnh vượt giới hạn dung lượng.')
      }
      chunks.push(value)
    }
    return await new Response(new Uint8Array(Buffer.concat(chunks, size)), {
      headers: { 'Content-Type': type },
    }).formData()
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, 'Dữ liệu tải lên không hợp lệ.')
  } finally {
    reader.releaseLock()
  }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request)
    const user = await sessionProfile()
    if (!user) throw new ApiError(401, 'Vui lòng đăng nhập.')
    if (user.disabled) throw new ApiError(403, 'Tài khoản đã bị khóa.')
    if (!await rateLimit(`review-photo:${user.id}`, 8, 60_000)) {
      throw new ApiError(429, 'Bạn đang gửi đánh giá quá nhanh.')
    }

    const form = await readForm(request)
    const photos = form.getAll('photo')
    const photo = photos[0]
    const rating = form.get('rating')
    const remove = form.get('removePhoto')
    const input = forgeAction.safeParse({
      action: 'review', productId: form.get('productId'), body: form.get('body'),
      rating: typeof rating === 'string' && /^[1-5]$/.test(rating) ? Number(rating) : null,
      removePhoto: remove === null || remove === 'false' ? undefined : remove === 'true' ? true : remove,
    })
    if (!input.success || input.data.action !== 'review' || photos.length > 1 ||
      (photo !== undefined && (!(photo instanceof File) || input.data.removePhoto))) {
      throw new ApiError(400, 'Dữ liệu đánh giá không hợp lệ.')
    }
    if (photo) await assertReviewEligibility(db, user.id, input.data.productId)
    const encoded = photo ? await encodeReviewPhoto(photo) : undefined
    await saveReview(user.id, input.data, encoded)
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof ApiError) return feedback(error.message, error.status)
    console.error('Forge review upload failed', error instanceof Error ? error.name : typeof error)
    return feedback('Không lưu được đánh giá. Vui lòng thử lại.', 500)
  }
}
