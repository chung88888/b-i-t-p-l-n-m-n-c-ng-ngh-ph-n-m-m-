import type { OrderStatus } from '@prisma/client'
import { ApiError } from '../lib/api-error'
import { db } from '../lib/db'
import type { Profile } from '../types/forge'
import type { ForgeAction } from '../validators/forge'
import { changePassword, register, reorder, setRestockSubscription, saveAddress, saveCart, saveCollection, saveReview, toggleWishlist } from './account'
import { saveArticle, saveBanner, saveCategory, saveCoupon, saveProduct } from './admin'
import { checkout, quote, requestReturn, resolveReturn, transitionOrder } from './checkout'
import { scheduleFlashSale } from './flash-sale'
import { geocode } from './geocode'
import { recordSearch } from './search'
import { orderStatuses } from './mappers'

const ok = { ok: true } as const

export async function runAction(input: ForgeAction, user: Profile | null) {
  if (user?.disabled) throw new ApiError(403, 'Tài khoản đã bị khóa.')
  switch (input.action) {
    case 'trackSearch':
      await recordSearch(input.query)
      return ok
    case 'geocode':
      return { ...ok, results: await geocode(input.input) }
    case 'register':
      await register(input)
      return ok
    case 'quote':
      return { ...ok, ...await quote(input.items, input.code, input.deliveryMethod) }
    case 'checkout':
      return { ...ok, order: await checkout(input, user?.id ?? null) }
  }

  if (!user) throw new ApiError(401, 'Vui lòng đăng nhập.')
  const userId = user.id
  switch (input.action) {
    case 'profile':
      await db.user.update({ where: { id: userId, disabled: false }, data: { name: input.name, phone: input.phone } })
      return ok
    case 'password':
      await changePassword(userId, input)
      return ok
    case 'address':
      await saveAddress(userId, input.data)
      return ok
    case 'deleteAddress':
      await db.address.delete({ where: { id: input.id, userId } })
      return ok
    case 'cart':
    case 'mergeCart':
      return { ...ok, cart: await saveCart(
        userId, input.items, input.action === 'mergeCart', input.action === 'mergeCart' ? input.requestId : undefined,
      ) }
    case 'cancelOrder':
      await transitionOrder(input.id, 'CANCELLED', userId, userId)
      return ok
    case 'requestReturn':
      await requestReturn(input.id, userId, input.reason)
      return ok
    case 'reorder':
      return { ...ok, unavailable: await reorder(userId, input.id) }
    case 'restock':
      await setRestockSubscription(userId, input.productId, input.subscribed)
      return ok
    case 'wishlist':
      await toggleWishlist(userId, input.productId)
      return ok
    case 'collection':
      await saveCollection(userId, input.data)
      return ok
    case 'removeCollection':
      await db.collectionItem.deleteMany({
        where: { productId: input.productId, collection: { userId } },
      })
      return ok
    case 'review':
      await saveReview(userId, input)
      return ok
  }

  if (user.role !== 'ADMIN') throw new ApiError(403, 'Bạn không có quyền quản trị.')
  switch (input.action) {
    case 'flashSale':
      await scheduleFlashSale(input, userId)
      break
    case 'product':
      // Legacy clients clone public product snapshots, including the original SKU.
      await saveProduct({ ...input.data, sku: undefined }, userId, true)
      break
    case 'category':
      await saveCategory(input.data)
      break
    case 'coupon':
      await saveCoupon(input.data)
      break
    case 'article':
      await saveArticle(input.data)
      break
    case 'banner':
      await saveBanner(input.data)
      break
    case 'deleteCategory':
      await db.category.delete({ where: { id: input.id } })
      break
    case 'deleteArticle':
      await db.article.delete({ where: { id: input.id } })
      break
    case 'deleteBanner':
      await db.banner.delete({ where: { id: input.id } })
      break
    case 'moderate':
      await db.review.update({ where: { id: input.id }, data: { visible: input.visible } })
      break
    case 'customer':
      await db.user.update({ where: { id: input.id, role: 'CUSTOMER' }, data: { disabled: input.disabled } })
      break
    case 'resolveReturn':
      await resolveReturn(input.id, input.decision, userId)
      break
    case 'order': {
      const status = (Object.keys(orderStatuses) as OrderStatus[])
        .find((key) => orderStatuses[key] === input.status)!
      await transitionOrder(input.id, status, userId)
      break
    }
  }
  return ok
}
