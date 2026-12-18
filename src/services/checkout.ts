import { createHash } from 'node:crypto'
import { Prisma, type OrderStatus } from '@prisma/client'
import { ApiError } from '../lib/api-error'
import { db, serializable } from '../lib/db'
import type { Line } from '../types/forge'
import type { ActionInput } from '../validators/forge'
import { allowedTransition, totals } from './commerce-rules'
import { orderInclude, toOrder } from './mappers'

async function priceCart(tx: Prisma.TransactionClient, items: Line[], code: string) {
  const [products, coupon] = await Promise.all([
    tx.product.findMany({
      where: { id: { in: items.map(({ productId }) => productId) }, active: true },
      select: { id: true, price: true, name: true, inventory: { select: { stock: true } } },
    }),
    code ? tx.coupon.findUnique({ where: { code } }) : null,
  ])
  if (code && !coupon?.active) throw new ApiError(400, 'Mã giảm giá không hợp lệ.')
  const catalog = new Map(products.map((product) => [product.id, product]))
  const priced = items.map(({ productId, quantity }) => {
    const product = catalog.get(productId)
    if (!product || (product.inventory?.stock ?? 0) < quantity) {
      throw new ApiError(409, 'Sản phẩm đã hết hàng hoặc không còn đủ số lượng.')
    }
    return { productId, quantity, price: product.price, name: product.name }
  })
  const subtotal = priced.reduce((sum, line) => sum + line.quantity * line.price, 0)
  const amounts = totals(subtotal, coupon?.percent ?? 0)
  if (subtotal > 2_147_483_647 || amounts.total > 2_147_483_647) {
    throw new ApiError(400, 'Giá trị giỏ hàng vượt giới hạn.')
  }
  return { priced, coupon, amounts }
}

export async function quote(items: Line[], code: string) {
  return db.$transaction(async (tx) => (await priceCart(tx, items, code)).amounts,
    { isolationLevel: 'RepeatableRead' })
}

export async function checkout(input: ActionInput<'checkout'>, userId: string | null) {
  const { requestId, shipping, method, code } = input
  const items = [...input.items].sort((a, b) => a.productId.localeCompare(b.productId))
  const requestFingerprint = createHash('sha256')
    .update(JSON.stringify({ items, shipping, method, code })).digest('hex')

  const findOrder = (client: Prisma.TransactionClient) =>
    client.order.findUnique({ where: { requestId }, include: orderInclude })
  function replay(order: NonNullable<Awaited<ReturnType<typeof findOrder>>>) {
    if (order.userId !== userId || order.requestFingerprint !== requestFingerprint) {
      throw new ApiError(409, 'Mã yêu cầu đã được dùng cho đơn hàng khác.')
    }
    return toOrder(order)
  }

  try {
    return await serializable(async (tx) => {
      const existing = await findOrder(tx)
      if (existing) return replay(existing)
      const { priced, coupon, amounts } = await priceCart(tx, items, code)
      for (const { productId, quantity } of priced) {
        const result = await tx.inventory.updateMany({
          where: { productId, stock: { gte: quantity }, product: { active: true } },
          data: { stock: { decrement: quantity }, sold: { increment: quantity } },
        })
        if (!result.count) throw new ApiError(409, 'Sản phẩm không còn đủ số lượng.')
      }

      const { shipping: shippingAmount, ...price } = amounts
      const order = await tx.order.create({
        data: {
          ...shipping, ...price, shipping: shippingAmount, requestId, requestFingerprint, userId,
          couponId: coupon?.id, couponCode: code, items: { create: priced },
          payment: { create: { method, amount: amounts.total } },
        },
        include: orderInclude,
      })
      if (userId) await tx.cartItem.deleteMany({ where: { cart: { userId } } })
      return toOrder(order)
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const existing = await findOrder(db)
      if (existing) return replay(existing)
    }
    throw error
  }
}

export async function transitionOrder(id: string, status: OrderStatus) {
  await serializable(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: orderInclude })
    if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng.')
    if (order.status === status) return
    if (!allowedTransition(order.status, status)) throw new ApiError(409, 'Không thể chuyển sang trạng thái này.')

    await tx.order.update({ where: { id }, data: { status } })
    if (status === 'CANCELLED') {
      for (const { productId, quantity } of order.items) {
        await tx.inventory.update({
          where: { productId },
          data: { stock: { increment: quantity }, sold: { decrement: quantity } },
        })
      }
      await tx.payment.update({ where: { orderId: id }, data: { status: 'CANCELLED' } })
    }
    if (status === 'COMPLETED' && order.payment?.method === 'COD') {
      await tx.payment.update({ where: { orderId: id }, data: { status: 'PAID' } })
    }
  })
}
