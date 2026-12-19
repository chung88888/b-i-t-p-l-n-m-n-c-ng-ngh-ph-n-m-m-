import { Prisma } from '@prisma/client'
import { db } from '../../lib/db'
import { buildSales, customerKey } from './analytics'
import { dateLabel, reportWindow, type ReportFilters } from './report-period'

export const metricLabels = {
  accounts:'Tài khoản khách hàng', activeProducts:'SKU đang bán', gross: 'Tổng doanh thu hàng hóa', net: 'Doanh thu thuần', cost: 'Giá vốn', profit: 'Lợi nhuận gộp',
  aov: 'Giá trị đơn trung bình', orders: 'Đơn hoàn thành', paidOrders: 'Đơn hoàn thành đã thanh toán', allOrders: 'Tổng đơn',
  customers: 'Khách mua hàng', newCustomers: 'Khách mới', returningCustomers: 'Khách quay lại',
  units: 'Sản phẩm đã bán ròng', cancellations: 'Đơn hủy', returns: 'Đơn trả được duyệt',
  lowStock: 'SKU sắp hết', outOfStock: 'SKU hết hàng', unknownCostUnits: 'Đơn vị chưa có giá vốn',
} as const
export const moneyMetrics = ['gross', 'net', 'cost', 'profit', 'aov']

export async function getReportOptions() {
  const [categories, grades, series] = await Promise.all([
    db.category.findMany({ orderBy: { name: 'asc' }, select: { name: true } }),
    db.grade.findMany({ orderBy: { name: 'asc' }, select: { name: true } }),
    db.series.findMany({ orderBy: { name: 'asc' }, select: { name: true } }),
  ])
  return { category: categories, grade: grades, series }
}

export async function getAdminReport(filters: ReportFilters, now = new Date()) {
  const { start, end, previousStart, previousEnd } = reportWindow(filters, now)
  const taxonomy = {
    ...(filters.category && { category: { name: filters.category } }),
    ...(filters.grade && { grade: { name: filters.grade } }),
    ...(filters.series && { series: { name: filters.series } }),
  } satisfies Prisma.ProductWhereInput
  const data = await db.$transaction(async tx => {
    const [accounts,rawOrders, catalog] = await Promise.all([
      tx.user.count({where:{role:'CUSTOMER'}}),
      tx.order.findMany({
        where: { OR: [{ createdAt: { gte: start, lt: end } }, { createdAt: { gte: previousStart, lt: previousEnd } }] },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true, createdAt: true, email: true, city: true, status: true, returnStatus: true, subtotal: true, shipping: true,
          discount: true, total: true, refundedAmount: true, payment: { select: { method: true, status: true } },
          items: { orderBy: { productId: 'asc' }, select: {
            productId: true, name: true, price: true, quantity: true, costPrice: true, category: true, grade: true,
            series: true, brand: true, product: { select: {
              category: { select: { name: true } }, grade: { select: { name: true } },
              series: { select: { name: true } }, brand: { select: { name: true } },
            } },
          } },
        },
      }),
      tx.product.findMany({
        where: { ...taxonomy, active: true },
        select: { id: true, name: true, sku: true, lowStockThreshold: true, inventory: { select: { stock: true } } },
        orderBy: { name: 'asc' },
      }),
    ])
    const emails = [...new Set(rawOrders.filter(order => order.status === 'COMPLETED').map(order => customerKey(order.email)))]
    const firstOrders = emails.length ? await tx.$queryRaw<{ email: string; date: Date }[]>`
      SELECT lower(trim(o.email)) AS email, min(o."createdAt") AS date FROM "Order" o
      LEFT JOIN "Payment" p ON p."orderId" = o.id
      WHERE o.status = 'COMPLETED' AND lower(trim(o.email)) = ANY(${emails}::text[])
        AND (p.status = 'PAID' OR (o."returnStatus" = 'APPROVED' AND o."refundedAmount" > 0))
      GROUP BY lower(trim(o.email))
    ` : []
    return { accounts, rawOrders, catalog, firstOrders }
  }, { isolationLevel: 'RepeatableRead' })
  const firstOrder = new Map(data.firstOrders.map(({ email, date }) => [email, date]))
  const orders = data.rawOrders.map(order => ({
    ...order,
    items: order.items.map(({ product, ...item }) => ({
      ...item, category: item.category ?? product.category.name,
      grade: item.grade ?? product.grade?.name ?? null, series: item.series ?? product.series?.name ?? null,
      brand: item.brand ?? product.brand.name,
    })),
  }))
  const current = buildSales(orders.filter(order => order.createdAt >= start && order.createdAt < end), firstOrder, filters, start, end)
  const previous = buildSales(
    orders.filter(order => order.createdAt >= previousStart && order.createdAt < previousEnd),
    firstOrder, filters, previousStart, previousEnd,
  )
  const inventory = data.catalog.map(({ inventory, ...product }) => ({ ...product, stock: inventory?.stock ?? 0 }))
  const soldByProduct = new Map(current.products.map(product => [product.id, product.units]))
  const low = inventory.filter(product => product.stock > 0 && product.stock <= product.lowStockThreshold)
  const out = inventory.filter(product => product.stock === 0)
  return {
    filters, generatedAt: now.toISOString(),
    period: { from: dateLabel(start), through: dateLabel(new Date(end.getTime() - 1)) },
    previousPeriod: { from: dateLabel(previousStart), through: dateLabel(new Date(previousEnd.getTime() - 1)) },
    ...current, metrics: { ...current.metrics, accounts:data.accounts, activeProducts:inventory.length, lowStock: low.length, outOfStock: out.length },
    previous: { metrics: previous.metrics, timeline: previous.timeline },
    inventory: { low, out },
    best: current.products.filter(product => product.units > 0).sort((a, b) => b.units - a.units || b.net - a.net).slice(0, 10),
    slow: inventory.filter(product => product.stock > 0)
      .map(product => ({ ...product, units: soldByProduct.get(product.id) ?? 0 }))
      .sort((a, b) => a.units - b.units || b.stock - a.stock).slice(0, 10),
  }
}
export type AdminReport = Awaited<ReturnType<typeof getAdminReport>>
