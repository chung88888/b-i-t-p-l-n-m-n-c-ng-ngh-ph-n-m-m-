import type { Prisma } from '@prisma/client'
import { ApiError } from '../lib/api-error'
import { db, serializable } from '../lib/db'
import { hashPassword, verifyPassword } from '../lib/password'
import type { Line } from '../types/forge'
import type { ActionInput } from '../validators/forge'
import { mergeLines } from './commerce-rules'
import { collectionStatuses } from './mappers'

export async function register({ name, email, password }: ActionInput<'register'>) {
  await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } })
}

export async function changePassword(userId: string, { currentPassword, password }: ActionInput<'password'>) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } })
  if (!await verifyPassword(currentPassword, user?.passwordHash)) {
    throw new ApiError(400, 'Mật khẩu hiện tại không đúng.')
  }
  const updated = await db.user.updateMany({
    where: { id: userId, passwordHash: user!.passwordHash, disabled: false },
    data: { passwordHash: await hashPassword(password) },
  })
  if (!updated.count) throw new ApiError(409, 'Tài khoản vừa thay đổi. Vui lòng thử lại.')
}

export async function saveAddress(userId: string, { id, ...data }: ActionInput<'address'>['data']) {
  if (id) {
    await db.address.update({ where: { id, userId }, data })
  } else {
    await db.address.create({ data: { ...data, userId } })
  }
}

async function writeCart(tx: Prisma.TransactionClient, userId: string, items: Line[], merge: boolean) {
  const cart = await tx.cart.upsert({
    where: { userId }, create: { userId }, update: { updatedAt: new Date() },
    include: { items: { select: { productId: true, quantity: true } } },
  })
  const saved = merge ? cart.items : []
  const productIds = [...new Set([...saved, ...items].map((line) => line.productId))]
  const rows = await tx.inventory.findMany({
    where: { productId: { in: productIds }, product: { active: true } },
    select: { productId: true, stock: true },
  })
  const stock = new Map(rows.map((row) => [row.productId, row.stock]))
  const merged = mergeLines(saved, items, stock)
  if (merged.length > 100) throw new ApiError(400, 'Giỏ hàng chỉ hỗ trợ tối đa 100 loại sản phẩm.')
  await tx.cartItem.deleteMany({ where: { cartId: cart.id } })
  if (merged.length) await tx.cartItem.createMany({
    data: merged.map((line) => ({ ...line, cartId: cart.id })),
  })
  return merged
}

export async function saveCart(userId: string, items: Line[], merge: boolean, requestId?: string) {
  return serializable(async (tx) => {
    if (merge && requestId) {
      const inserted = await tx.cartMerge.createMany({ data: { userId, requestId }, skipDuplicates: true })
      if (!inserted.count) return tx.cartItem.findMany({
        where: { cart: { userId }, product: { active: true } },
        select: { productId: true, quantity: true },
      })
    }
    return writeCart(tx, userId, items, merge)
  })
}

export async function reorder(userId: string, id: string) {
  return serializable(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id, userId },
      select: { items: { select: { productId: true, quantity: true } } },
    })
    if (!order) throw new ApiError(404, 'Không tìm thấy đơn hàng.')
    const lines = await writeCart(tx, userId, order.items, true)
    return order.items.filter(item => !lines.some(line => line.productId === item.productId)).length
  })
}

export async function setRestockSubscription(userId: string, productId: string, subscribed: boolean) {
  await serializable(async (tx) => {
    if (!subscribed) {
      await tx.restockSubscription.deleteMany({ where: { userId, productId } })
      return
    }
    const product = await tx.product.findUnique({
      where: { id: productId, active: true }, select: { inventory: { select: { stock: true } } },
    })
    if (!product) throw new ApiError(404, 'Không tìm thấy sản phẩm.')
    if (product.inventory?.stock) throw new ApiError(409, 'Sản phẩm đang có hàng.')
    await tx.restockSubscription.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId }, update: {},
    })
  })
}

async function activeProduct(tx: Prisma.TransactionClient, id: string) {
  const product = await tx.product.findUnique({ where: { id, active: true }, select: { price: true } })
  if (!product) throw new ApiError(404, 'Không tìm thấy sản phẩm.')
  return product
}

export async function toggleWishlist(userId: string, productId: string) {
  await serializable(async (tx) => {
    const removed = await tx.wishlist.deleteMany({ where: { userId, productId } })
    if (removed.count) return
    await activeProduct(tx, productId)
    await tx.wishlist.create({ data: { userId, productId } })
  })
}

export async function saveCollection(userId: string, data: ActionInput<'collection'>['data']) {
  await serializable(async (tx) => {
    const { productId, progress, note } = data
    const product = await activeProduct(tx, productId)
    const collection = await tx.collection.upsert({ where: { userId }, create: { userId }, update: {} })
    const status = data.status === collectionStatuses.OWNED ? 'OWNED'
      : data.status === collectionStatuses.BUILDING ? 'BUILDING' : 'COMPLETE'
    await tx.collectionItem.upsert({
      where: { collectionId_productId: { collectionId: collection.id, productId } },
      create: { collectionId: collection.id, productId, status, progress, note, price: product.price },
      update: { status, progress, note },
    })
  })
}

export async function assertReviewEligibility(tx: Prisma.TransactionClient, userId: string, productId: string) {
  await activeProduct(tx, productId)
  const purchased = await tx.orderItem.findFirst({
    where: { productId, order: { userId, status: 'COMPLETED', returnStatus: { not: 'APPROVED' }, payment: { status: 'PAID' } } },
    select: { id: true },
  })
  if (!purchased) throw new ApiError(403, 'Bạn có thể đánh giá sau khi đã mua và nhận sản phẩm.')
}

export async function saveReview(
  userId: string,
  { productId, rating, body, removePhoto }: ActionInput<'review'>,
  photo?: Uint8Array<ArrayBuffer>,
) {
  await serializable(async (tx) => {
    await assertReviewEligibility(tx, userId, productId)
    const review = await tx.review.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId, rating, body },
      update: { rating, body, visible: false },
      select: { id: true },
    })
    if (photo) {
      await tx.reviewPhoto.upsert({
        where: { reviewId: review.id },
        create: { reviewId: review.id, bytes: photo },
        update: { bytes: photo },
      })
    } else if (removePhoto) {
      await tx.reviewPhoto.deleteMany({ where: { reviewId: review.id } })
    }
  })
}
