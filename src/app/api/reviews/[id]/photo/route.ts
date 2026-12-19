import { db } from '../../../../../lib/db'
import { sessionProfile } from '../../../../../services/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const privateHeaders = { 'Cache-Control': 'private, no-store' }

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[\w-]{1,100}$/.test(id)) return new Response(null, { status: 404, headers: privateHeaders })
  const select = { bytes: true } as const
  let photo = await db.reviewPhoto.findUnique({
    where: { reviewId: id, review: { visible: true, product: { active: true } } },
    select,
  })
  if (!photo) {
    const user = await sessionProfile()
    if (user?.role === 'ADMIN' && !user.disabled) {
      photo = await db.reviewPhoto.findUnique({ where: { reviewId: id }, select })
    }
  }
  if (!photo) return new Response(null, { status: 404, headers: privateHeaders })
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      ...privateHeaders,
      'Content-Type': 'image/webp',
      'Content-Disposition': 'inline; filename="review.webp"',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
