import { shippingFee, type DeliveryMethod, type Line } from '../types/forge'
import type { OrderStatus } from '@prisma/client'

export function totals(subtotal: number, percent: number, deliveryMethod: DeliveryMethod = 'STANDARD') {
  const shipping = subtotal === 0 || deliveryMethod === 'PICKUP' ? 0
    : deliveryMethod === 'EXPRESS' ? 60_000 : shippingFee(subtotal)
  const discount = Math.floor(subtotal * percent / 100)
  return { subtotal, shipping, discount, total: subtotal + shipping - discount }
}

export function mergeLines(saved: Line[], incoming: Line[], stock: ReadonlyMap<string, number>) {
  const quantities = new Map<string, number>()
  for (const { productId, quantity } of [...saved, ...incoming]) {
    const available = stock.get(productId) ?? 0
    if (available > 0) {
      quantities.set(productId, Math.min(available, 999, (quantities.get(productId) ?? 0) + quantity))
    }
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }))
}

const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'PACKING',
  PACKING: 'SHIPPING',
  SHIPPING: 'COMPLETED',
}

export function allowedTransition(from: OrderStatus, to: OrderStatus) {
  return nextStatus[from] === to ||
    (to === 'CANCELLED' && (from === 'PENDING' || from === 'CONFIRMED' || from === 'PACKING'))
}

export function canCustomerCancel(status: OrderStatus) {
  return status === 'PENDING' || status === 'CONFIRMED'
}
