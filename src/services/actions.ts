import type { OrderStatus } from '@prisma/client'
import { ApiError } from '../lib/api-error'
import { db } from '../lib/db'
import type { Profile } from '../types/forge'
import type { ForgeAction } from '../validators/forge'
import { changePassword, register, saveAddress, saveCart, saveCollection, saveReview, toggleWishlist } from './account'
import { saveArticle, saveBanner, saveCategory, saveCoupon, saveProduct } from './admin'
import { checkout, quote, transitionOrder } from './checkout'
import { orderStatuses } from './mappers'

const ok = { ok: true } as const

export async function runAction(input: ForgeAction, user: Profile | null) {
  if (user?.disabled) throw new ApiError(403, 'Tài khoản đã bị khóa.')
  switch (input.action) {
    case 'register':
      await register(input)
      return ok
    case 'quote':
      return { ...ok, ...await quote(input.items, input.code) }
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
      await saveCart(userId, input.items, input.action === 'mergeCart')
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
    case 'product':
      await saveProduct(input.data)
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
    case 'order': {
      const status = (Object.keys(orderStatuses) as OrderStatus[])
        .find((key) => orderStatuses[key] === input.status)!
      await transitionOrder(input.id, status)
      break
    }
  }
  return ok
}
