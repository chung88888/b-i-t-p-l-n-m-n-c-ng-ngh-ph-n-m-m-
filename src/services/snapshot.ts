import { db } from '../lib/db'
import { pickupAddress } from './delivery'
import { geocodingEnabled } from './geocode'
import type { Snapshot } from '../types/forge'
import { collectionStatuses, orderInclude, productInclude, toOrder, toProduct } from './mappers'
import { profileSelect, sessionProfile } from './session'

export async function getSnapshot(): Promise<Snapshot> {
  const profile = await sessionProfile()
  const user = profile?.disabled ? null : profile
  const admin = user?.role === 'ADMIN'
  const activeProduct = admin ? {} : { active: true }
  const [
    products, categories, articles, banners, reviews, ratings, cart, wishlist,
    collection, addresses, orders, customers, coupons, loyalty, restock,
  ] = await Promise.all([
    db.product.findMany({ where: activeProduct, include: productInclude, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] }),
    db.category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    db.article.findMany({ select: { id: true, title: true, body: true, type: true }, orderBy: { createdAt: 'desc' } }),
    db.banner.findMany({ select: { id: true, title: true, image: true, href: true }, orderBy: { createdAt: 'asc' } }),
    db.review.findMany({
      where: admin ? {} : { visible: true, product: activeProduct },
      select: { id: true, productId: true, rating: true, body: true, visible: true, user: { select: { name: true } }, photo: { select: { reviewId: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    db.review.groupBy({ by: ['productId'], where: { visible: true }, _avg: { rating: true } }),
    user ? db.cartItem.findMany({
      where: { cart: { userId: user.id }, product: activeProduct },
      select: { productId: true, quantity: true }, orderBy: { createdAt: 'asc' },
    }) : [],
    user ? db.wishlist.findMany({ where: { userId: user.id, product: activeProduct }, select: { productId: true } }) : [],
    user ? db.collectionItem.findMany({
      where: { collection: { userId: user.id }, product: activeProduct },
      select: { productId: true, status: true, progress: true, note: true, price: true },
      orderBy: { createdAt: 'desc' },
    }) : [],
    user ? db.address.findMany({
      where: { userId: user.id }, select: { id: true, name: true, phone: true, city: true, address: true, ward: true, latitude: true, longitude: true },
      orderBy: { createdAt: 'asc' },
    }) : [],
    user ? db.order.findMany({ where: admin ? {} : { userId: user.id }, include: orderInclude, orderBy: { createdAt: 'desc' } }) : [],
    admin ? db.user.findMany({ where: { role: 'CUSTOMER' }, select: profileSelect, orderBy: { createdAt: 'desc' } }) : [],
    admin ? db.coupon.findMany({ select: { id: true, code: true, percent: true, active: true }, orderBy: { code: 'asc' } }) : [],
    user ? db.user.findUnique({ where: { id: user.id }, select: { loyaltyPoints: true } }) : null,
    user ? db.restockSubscription.findMany({
      where: { userId: user.id, product: { active: true } }, select: { productId: true },
    }) : [],
  ])
  const averages = new Map(ratings.map(({ productId, _avg }) => [productId, _avg.rating ?? 0]))
  const now = new Date()
  return {
    products: products.map((row) => toProduct(row, averages.get(row.id) ?? 0, now)),
    categories, articles, banners, reviews: reviews.map(({ user: author, photo, ...review }) => ({
      ...review, name: author.name, photoUrl: photo ? `/api/reviews/${encodeURIComponent(review.id)}/photo` : null,
    })),
    user, cart, wishlist: wishlist.map(({ productId }) => productId),
    collection: collection.map(({ status, ...entry }) => ({ ...entry, status: collectionStatuses[status] })),
    addresses, orders: orders.map(toOrder), customers, coupons,
    accountOrders: admin ? orders.filter(row => row.userId === user.id).map(toOrder) : undefined,
    loyaltyPoints: loyalty?.loyaltyPoints ?? 0, restockSubscriptions: restock.map(row => row.productId),
    pickupAddress: pickupAddress(), geocodingEnabled: geocodingEnabled(),
  }
}
