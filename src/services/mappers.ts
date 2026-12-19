import { type OrderStatus, type Prisma } from '@prisma/client'
import { storefrontPricing } from './pricing'
import { canCustomerCancel } from './commerce-rules'
import { statuses, type Entry, type Order, type Product } from '../types/forge'

export const orderStatuses = {
  PENDING: statuses[0], CONFIRMED: statuses[1], PACKING: statuses[2],
  SHIPPING: statuses[3], COMPLETED: statuses[4], CANCELLED: statuses[5],
} satisfies Record<OrderStatus, Order['status']>

export const collectionStatuses = {
  OWNED: 'Đã sở hữu', BUILDING: 'Đang lắp ráp', COMPLETE: 'Đã hoàn thành',
} as const satisfies Record<string, Entry['status']>

export const orderInclude = {
  items: { orderBy: { productId: 'asc' } },
  payment: true,
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.OrderInclude

export function toOrder(order: Prisma.OrderGetPayload<{ include: typeof orderInclude }>): Order {
  return {
    id: order.id, createdAt: order.createdAt.toISOString(), status: orderStatuses[order.status],
    name: order.name, email: order.email, phone: order.phone, city: order.city,
    address: order.address, note: order.note, total: order.total, discount: order.discount,
    ward: order.ward, latitude: order.latitude, longitude: order.longitude,
    shipping: order.shipping, method: order.payment?.method ?? 'COD',
    paymentStatus: order.payment?.status ?? 'PENDING', deliveryMethod: order.deliveryMethod,
    returnStatus: order.returnStatus, refundedAmount: order.refundedAmount,
    canCancel: canCustomerCancel(order.status),
    canReturn: order.status === 'COMPLETED' && order.returnStatus === 'NONE',
    events: order.events.map(event => ({
      status: orderStatuses[event.status], returnStatus: event.returnStatus, createdAt: event.createdAt.toISOString(),
    })),
    items: order.items.map(({ productId, name, price, quantity }) => ({ productId, name, price, quantity })),
  }
}

export const productInclude = {
  grade: true, series: true, brand: true, category: true, inventory: true, flashSale: true,
  model: true, specification: true, images: { orderBy: { position: 'asc' } },
} as const

export function toProduct(row: Prisma.ProductGetPayload<{ include: typeof productInclude }>, rating: number, now = new Date()): Product {
  return {
    id: row.id, sku: row.sku, name: row.name, grade: row.grade?.name ?? '', series: row.series?.name ?? '',
    brand: row.brand.name, category: row.category.name, ...storefrontPricing(row, now),
    stock: row.inventory?.stock ?? 0, sold: row.inventory?.sold ?? 0, rating,
    images: row.images.map(({ path }) => path), model: row.model?.path ?? null,
    scale: row.specification?.scale ?? '', height: row.specification?.height ?? 0,
    difficulty: row.specification?.difficulty ?? 1, detail: row.specification?.detail ?? 1,
    hours: row.specification?.hours ?? '', description: row.description, accessories: row.accessories,
    createdAt: row.createdAt.toISOString(), active: row.active, preorder: row.preorder,
  }
}
