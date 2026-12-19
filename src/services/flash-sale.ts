import { ApiError } from '../lib/api-error'
import { serializable } from '../lib/db'
import type { ActionInput } from '../validators/forge'

export async function scheduleFlashSale({ productId, sale }: ActionInput<'flashSale'>, actorId: string) {
  await serializable(async tx => {
    const product = await tx.product.findUnique({ where: { id: productId }, select: { price: true } })
    if (!product) throw new ApiError(404, 'Không tìm thấy sản phẩm.')
    if (sale) {
      const startsAt = new Date(sale.startsAt)
      const endsAt = new Date(sale.endsAt)
      if (startsAt >= endsAt || endsAt <= new Date() || sale.price >= product.price) {
        throw new ApiError(400, 'Lịch phải còn hiệu lực và giá flash sale phải thấp hơn giá sản phẩm.')
      }
      const data = { price: sale.price, startsAt, endsAt }
      await tx.flashSale.upsert({ where: { productId }, create: { productId, ...data }, update: data })
    } else {
      const removed = await tx.flashSale.deleteMany({ where: { productId } })
      if (!removed.count) return
    }
    await tx.auditLog.create({
      data: { actorId, action: sale ? 'FLASH_SALE_SCHEDULE' : 'FLASH_SALE_REMOVE', targetType: 'Product', targetId: productId },
    })
  })
}
