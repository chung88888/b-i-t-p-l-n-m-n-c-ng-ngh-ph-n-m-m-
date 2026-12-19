import { createHash } from 'node:crypto'
import { Prisma, type OrderStatus } from '@prisma/client'
import { ApiError } from '../lib/api-error'
import { db, serializable } from '../lib/db'
import type { DeliveryMethod, Line } from '../types/forge'
import type { ActionInput } from '../validators/forge'
import { allowedTransition, canCustomerCancel, totals } from './commerce-rules'
import { pickupAddress, requireDeliveryMethod } from './delivery'
import { activeSale } from './pricing'
import { checkoutPayments } from './payment'
import { orderInclude, toOrder } from './mappers'

async function priceCart(tx: Prisma.TransactionClient, items: Line[], code: string, deliveryMethod: DeliveryMethod) {
  requireDeliveryMethod(deliveryMethod)
  const [products, coupon] = await Promise.all([
    tx.product.findMany({
      where: { id: { in: items.map(({ productId }) => productId) }, active: true },
      select: {
        id: true, price: true, flashSale: true, costPrice: true, name: true, inventory: { select: { stock: true } },
        grade: { select: { name: true } }, series: { select: { name: true } },
        brand: { select: { name: true } }, category: { select: { name: true } },
      },
    }),
    code ? tx.coupon.findUnique({ where: { code } }) : null,
  ])
  if (code && !coupon?.active) throw new ApiError(400, 'Mã giảm giá không hợp lệ.')
  const catalog = new Map(products.map((product) => [product.id, product]))
  const now = new Date()
  const priced = items.map(({ productId, quantity }) => {
    const product = catalog.get(productId)
    if (!product || (product.inventory?.stock ?? 0) < quantity) {
      throw new ApiError(409, 'Sản phẩm đã hết hàng hoặc không còn đủ số lượng.')
    }
    return {
      productId, quantity, price: activeSale(product, now)?.price ?? product.price, name: product.name, costPrice: product.costPrice,
      grade: product.grade?.name, series: product.series?.name, brand: product.brand.name, category: product.category.name,
    }
  })
  const subtotal = priced.reduce((sum, line) => sum + line.quantity * line.price, 0)
  const amounts = totals(subtotal, coupon?.percent ?? 0, deliveryMethod)
  if (subtotal > 2_147_483_647 || amounts.total > 2_147_483_647) {
    throw new ApiError(400, 'Giá trị giỏ hàng vượt giới hạn.')
  }
  return { priced, coupon, amounts }
}

export async function quote(items: Line[], code: string, deliveryMethod: DeliveryMethod = 'STANDARD') {
  return db.$transaction(async (tx) => (await priceCart(tx, items, code, deliveryMethod)).amounts,
    { isolationLevel: 'RepeatableRead' })
}

export async function checkout(input: ActionInput<'checkout'>, userId: string | null) {
  const { requestId, shipping, method, code, deliveryMethod = 'STANDARD', expectedTotal } = input
  const items = [...input.items].sort((a, b) => a.productId.localeCompare(b.productId))
  const requestFingerprint = createHash('sha256')
    .update(JSON.stringify({ items, shipping, method, code, ...(deliveryMethod === 'STANDARD' ? {} : { deliveryMethod }) })).digest('hex')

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
      const { priced, coupon, amounts } = await priceCart(tx, items, code, deliveryMethod)
      if (expectedTotal !== undefined && amounts.total !== expectedTotal) {
        throw new ApiError(409, 'Tổng tiền đã thay đổi. Vui lòng kiểm tra lại đơn hàng.')
      }
      const movements: Prisma.InventoryMovementCreateManyOrderInput[] = []
      for (const { productId, quantity } of priced) {
        const result = await tx.inventory.updateMany({
          where: { productId, stock: { gte: quantity }, product: { active: true } },
          data: { stock: { decrement: quantity }, sold: { increment: quantity } },
        })
        if (!result.count) throw new ApiError(409, 'Sản phẩm không còn đủ số lượng.')
        const { stock } = await tx.inventory.findUniqueOrThrow({ where: { productId }, select: { stock: true } })
        movements.push({ productId, delta: -quantity, balance: stock, reason: 'ORDER', actorId: userId })
      }

      const { shipping: shippingAmount, ...price } = amounts
      const order = await tx.order.create({
        data: {
          ...shipping,
          ...(deliveryMethod === 'PICKUP' && { address: pickupAddress()!, city: 'Nhận tại cửa hàng', ward: null, latitude: null, longitude: null }),
          ...price, deliveryMethod, shipping: shippingAmount, requestId, requestFingerprint, userId,
          couponId: coupon?.id, couponCode: code, items: { create: priced },
          payment: { create: { method, amount: amounts.total, ...checkoutPayments[method] } },
          events: { create: { status: 'PENDING', actorId: userId } },
          inventoryMovements: { createMany: { data: movements } },
        },
        include: orderInclude,
      })
      if (userId) await tx.cartItem.deleteMany({
        where: { cart: { userId }, productId: { in: items.map(line => line.productId) } },
      })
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

type OrderWithDetails = Prisma.OrderGetPayload<{ include: typeof orderInclude }>

async function restockOrder(tx: Prisma.TransactionClient, order: OrderWithDetails, reason: 'CANCELLATION' | 'RETURN', actorId?: string) {
  for (const { productId, quantity } of order.items) {
    const inventory = await tx.inventory.findUniqueOrThrow({ where: { productId } })
    const updated = await tx.inventory.update({
      where: { productId },
      data: { stock: { increment: quantity }, sold: Math.max(0, inventory.sold - quantity) },
    })
    await tx.inventoryMovement.create({
      data: { productId, orderId: order.id, reason, actorId, delta: quantity, balance: updated.stock },
    })
  }
}

async function auditOrder(tx: Prisma.TransactionClient, id: string, action: string, actorId?: string) {
  if (actorId) await tx.auditLog.create({ data: { actorId, action, targetType: 'Order', targetId: id } })
}

export async function transitionOrder(id: string, status: OrderStatus, actorId?: string, customerId?: string) {
  await serializable(async (tx) => {
    const order = await tx.order.findUnique({ where: { id, ...(customerId && { userId: customerId }) }, include: orderInclude })
    if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng.')
    if (order.status === status) return
    if (!allowedTransition(order.status, status) || (customerId && !canCustomerCancel(order.status))) {
      throw new ApiError(409, 'Không thể chuyển sang trạng thái này.')
    }

    const paid = order.payment?.status === 'PAID'
    const completingCod = status === 'COMPLETED' && order.payment?.method === 'COD'
    const points = status === 'COMPLETED' && order.userId && (paid || completingCod)
      ? Math.floor((order.subtotal - order.discount) / 100_000) : 0
    await tx.order.update({
      where: { id },
      data: {
        status, loyaltyPoints: points,
        ...(status === 'CANCELLED' && paid && { refundedAmount: order.total }),
        events: { create: { status, actorId } },
      },
    })
    if (status === 'CANCELLED') {
      await restockOrder(tx, order, 'CANCELLATION', actorId)
      if (order.payment) await tx.payment.update({ where: { orderId: id }, data: { status: 'CANCELLED' } })
    }
    if (completingCod) await tx.payment.update({ where: { orderId: id }, data: { status: 'PAID' } })
    if (points && order.userId) await tx.user.update({
      where: { id: order.userId }, data: { loyaltyPoints: { increment: points } },
    })
    await auditOrder(tx, id, `ORDER_${status}`, actorId)
  })
}

export async function requestReturn(id: string, userId: string, reason: string) {
  await serializable(async (tx) => {
    const order = await tx.order.findUnique({ where: { id, userId } })
    if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng.')
    if (order.returnStatus === 'REQUESTED') return
    if (order.status !== 'COMPLETED' || order.returnStatus !== 'NONE') {
      throw new ApiError(409, 'Đơn hàng chưa đủ điều kiện trả hàng.')
    }
    await tx.order.update({
      where: { id },
      data: {
        returnStatus: 'REQUESTED', returnReason: reason,
        events: { create: { status: order.status, returnStatus: 'REQUESTED', actorId: userId } },
      },
    })
    await auditOrder(tx, id, 'RETURN_REQUESTED', userId)
  })
}

export async function resolveReturn(id: string, decision: 'APPROVED' | 'REJECTED', actorId?: string) {
  await serializable(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: orderInclude })
    if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng.')
    if (order.returnStatus === decision) return
    if (order.status !== 'COMPLETED' || order.returnStatus !== 'REQUESTED') {
      throw new ApiError(409, 'Đơn hàng không có yêu cầu trả hàng đang chờ.')
    }
    const refunded = decision === 'APPROVED' && order.payment?.status === 'PAID'
    await tx.order.update({
      where: { id },
      data: {
        returnStatus: decision, refundedAmount: refunded ? order.total : 0,
        ...(decision === 'APPROVED' && { loyaltyPoints: 0 }),
        events: { create: { status: order.status, returnStatus: decision, actorId } },
      },
    })
    if (decision === 'APPROVED') {
      await restockOrder(tx, order, 'RETURN', actorId)
      if (order.loyaltyPoints && order.userId) await tx.user.update({
        where: { id: order.userId }, data: { loyaltyPoints: { decrement: order.loyaltyPoints } },
      })
    }
    await auditOrder(tx, id, `RETURN_${decision}`, actorId)
  })
}
