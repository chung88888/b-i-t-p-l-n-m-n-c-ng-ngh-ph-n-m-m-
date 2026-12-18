import { type OrderStatus, type Prisma } from '@prisma/client'
import { statuses, type Entry, type Order, type Product } from '../types/forge'

export const orderStatuses = {
  PENDING: statuses[0], CONFIRMED: statuses[1], PACKING: statuses[2],
  SHIPPING: statuses[3], COMPLETED: statuses[4], CANCELLED: statuses[5],
} satisfies Record<OrderStatus, Order['status']>

export const collectionStatuses = {
  OWNED: 'Đã sở hữu', BUILDING: 'Đang lắp ráp', COMPLETE: 'Đã hoàn thành',
} as const satisfies Record<string, Entry['status']>

export const orderInclude = { items: { orderBy: { productId: 'asc' } }, payment: true } as const

export function toOrder(order: Prisma.OrderGetPayload<{ include: typeof orderInclude }>): Order {
  return {
    id: order.id, createdAt: order.createdAt.toISOString(), status: orderStatuses[order.status],
    name: order.name, email: order.email, phone: order.phone, city: order.city,
    address: order.address, note: order.note, total: order.total, discount: order.discount,
    shipping: order.shipping, method: order.payment!.method,
    items: order.items.map(({ productId, name, price, quantity }) => ({ productId, name, price, quantity })),
  }
}

export const productInclude = {
  grade: true, series: true, brand: true, category: true, inventory: true,
  model: true, specification: true, images: { orderBy: { position: 'asc' } },
} as const

export function toProduct(row: Prisma.ProductGetPayload<{ include: typeof productInclude }>, rating: number): Product {
  return {
    id: row.id, name: row.name, grade: row.grade?.name ?? '', series: row.series?.name ?? '',
    brand: row.brand.name, category: row.category.name, price: row.price, oldPrice: row.oldPrice,
    stock: row.inventory?.stock ?? 0, sold: row.inventory?.sold ?? 0, rating,
    images: row.images.map(({ path }) => path), model: row.model?.path ?? null,
    scale: row.specification?.scale ?? '', height: row.specification?.height ?? 0,
    difficulty: row.specification?.difficulty ?? 1, detail: row.specification?.detail ?? 1,
    hours: row.specification?.hours ?? '', description: row.description, accessories: row.accessories,
    createdAt: row.createdAt.toISOString(), active: row.active, preorder: row.preorder,
  }
}
