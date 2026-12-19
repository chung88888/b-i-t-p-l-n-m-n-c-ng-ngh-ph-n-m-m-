import type { OrderStatus, ReturnStatus } from '@prisma/client'
import { periodKey, periodKeys, type ReportFilters } from './report-period'

type SaleItem = {
  productId: string; name: string; price: number; quantity: number; costPrice: number | null
  category: string | null; grade: string | null; series: string | null; brand: string | null
}
export type ReportOrder = {
  id: string; createdAt: Date; email: string; city: string; status: OrderStatus; returnStatus: ReturnStatus
  subtotal: number; shipping: number; discount: number; total: number; refundedAmount: number
  payment: { method: string; status: string } | null; items: SaleItem[]
}
type Sales = { gross: number; net: number; knownCost: number; unknownCostUnits: number; units: number }
const sales = (): Sales => ({ gross: 0, net: 0, knownCost: 0, unknownCostUnits: 0, units: 0 })
const summarize = (value: Sales) => ({
  ...value,
  cost: value.unknownCostUnits ? null : value.knownCost,
  profit: value.unknownCostUnits ? null : value.net - value.knownCost,
})

export const isRealizedSale = (order: ReportOrder) => order.status === 'COMPLETED' &&
  (order.payment?.status === 'PAID' || (order.returnStatus === 'APPROVED' && order.refundedAmount > 0))

export const customerKey = (email: string) => email.trim().toLowerCase()
export const dimensions = ['category', 'grade', 'series', 'brand', 'method', 'region'] as const
const unknown = 'Chưa xác định'

function accumulate(target: Sales, line: Sales) {
  target.gross += line.gross
  target.net += line.net
  target.knownCost += line.knownCost
  target.unknownCostUnits += line.unknownCostUnits
  target.units += line.units
}

function byKey<T>(map: Map<string, T>, key: string, create: () => T) {
  const existing = map.get(key)
  if (existing !== undefined) return existing
  const value = create()
  map.set(key, value)
  return value
}

export function buildSales(
  orders: ReportOrder[], firstOrder: Map<string, Date>, filters: Pick<ReportFilters, 'category' | 'grade' | 'series' | 'bucket'>,
  start: Date, end: Date,
) {
  const total = sales()
  const timeline = new Map(periodKeys(start, end, filters.bucket).map(key => [key, sales()]))
  const products = new Map<string, Sales & { name: string }>()
  const customers = new Map<string, { name: string; orders: number; net: number }>()
  const groups = Object.fromEntries(dimensions.map(key => [key, new Map<string, Sales>()])) as Record<typeof dimensions[number], Map<string, Sales>>
  const statuses = new Map<string, number>()
  let completed = 0
  let paidOrders = 0
  let cancellations = 0
  let returns = 0

  for (const order of orders) {
    const matching = (item: SaleItem) => (['category', 'grade', 'series'] as const)
      .every(key => !filters[key] || filters[key] === item[key])
    if (!order.items.some(matching)) continue
    statuses.set(order.status, (statuses.get(order.status) ?? 0) + 1)
    if (order.status === 'CANCELLED') cancellations++
    if (order.status !== 'COMPLETED') continue
    completed++
    const returned = order.returnStatus === 'APPROVED'
    if (returned) returns++
    if (!isRealizedSale(order)) continue
    paidOrders++
    const customer = customerKey(order.email)
    const buyer = byKey(customers, customer, () => ({ name: customer || unknown, orders: 0, net: 0 }))
    buyer.orders++
    const bucket = byKey(timeline, periodKey(order.createdAt, filters.bucket), sales)
    const merchandise = Math.max(0, order.subtotal - order.discount)
    // The recorded refund includes shipping. Allocate its merchandise portion in the original ratio.
    const refunded = order.total ? Math.round(merchandise * Math.min(order.total, order.refundedAmount) / order.total) : 0
    const recognized = returned ? 0 : Math.max(0, merchandise - refunded)
    let runningGross = 0
    let allocated = 0
    for (const item of order.items) {
      const gross = item.price * item.quantity
      runningGross += gross
      const throughLine = order.subtotal ? Math.round(recognized * runningGross / order.subtotal) : 0
      const net = throughLine - allocated
      allocated = throughLine
      if (!matching(item)) continue
      const units = returned ? 0 : item.quantity
      const line = { gross, net, units, knownCost: (item.costPrice ?? 0) * units, unknownCostUnits: item.costPrice === null ? units : 0 }
      accumulate(total, line)
      accumulate(bucket, line)
      accumulate(byKey(products, item.productId, () => ({ ...sales(), name: item.name })), line)
      buyer.net += net
      const labels = { ...item, method: order.payment?.method, region: order.city.trim() }
      for (const key of dimensions) accumulate(byKey(groups[key], labels[key] || unknown, sales), line)
    }
  }
  const newCustomers = [...customers.keys()].filter(key => {
    const date = firstOrder.get(key)
    return date && date >= start && date < end
  }).length
  return {
    metrics: {
      ...summarize(total), aov: paidOrders ? Math.round(total.net / paidOrders) : 0,
      orders: completed, paidOrders, allOrders: [...statuses.values()].reduce((sum, count) => sum + count, 0),
      customers: customers.size, newCustomers, returningCustomers: customers.size - newCustomers,
      cancellations, returns,
    },
    timeline: [...timeline].map(([name, value]) => ({ name, ...summarize(value) })),
    products: [...products].map(([id, value]) => ({ id, name: value.name, ...summarize(value) })),
    customers: [...customers.values()].sort((a, b) => b.net - a.net),
    groups: Object.fromEntries(dimensions.map(key => [key,
      [...groups[key]].map(([name, value]) => ({ name, ...summarize(value) })).sort((a, b) => b.net - a.net),
    ])) as Record<typeof dimensions[number], ({ name: string } & ReturnType<typeof summarize>)[]>,
    statuses: [...statuses].map(([name, count]) => ({ name, count })),
  }
}
