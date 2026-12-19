import { ApiError } from '../lib/api-error'

export const maxReviewPhoto = 3 * 1024 * 1024
const maxStoredBytes = 1024 * 1024
const rasterMimeTypes = new Map([
  ['jpeg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp'],
])

export async function encodeReviewPhoto(photo: File) {
  if (!photo.size || photo.size > maxReviewPhoto) {
    throw new ApiError(photo.size ? 413 : 400, 'Ảnh đánh giá cần có dung lượng từ 1 byte đến 3 MiB.')
  }
  if (![...rasterMimeTypes.values()].includes(photo.type)) {
    throw new ApiError(415, 'Ảnh đánh giá cần là JPEG, PNG hoặc WebP.')
  }
  const { default: sharp } = await import('sharp')
  try {
    const image = sharp(new Uint8Array(await photo.arrayBuffer()), {
      failOn: 'warning', limitInputPixels: 16_000_000, sequentialRead: true,
    })
    const { format, pages } = await image.metadata()
    if (!format || rasterMimeTypes.get(format) !== photo.type || (pages ?? 1) > 1) {
      throw new ApiError(415, 'Định dạng hoặc nội dung ảnh đánh giá không được hỗ trợ.')
    }
    const encoded = await image.rotate().resize({
      width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true,
    }).webp({ quality: 80 }).toBuffer()
    if (encoded.length > maxStoredBytes) throw new ApiError(413, 'Ảnh sau khi xử lý vượt giới hạn dung lượng.')
    return new Uint8Array(encoded)
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, 'Không đọc được ảnh đánh giá hoặc ảnh vượt giới hạn kích thước.')
  }
}
