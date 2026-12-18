import { describe, expect, it } from 'vitest'
import { buildSales, type ReportOrder } from '../../src/services/admin-portal/analytics'
import { reportWindow } from '../../src/services/admin-portal/report-period'

const item = { productId: 'kit', name: 'Kit', price: 100, quantity: 2, costPrice: 40, category: 'Kit', grade: 'HG', series: 'UC', brand: 'Forge' }
const paid: ReportOrder = {
  id: '1', createdAt: new Date('2026-12-01T02:00Z'), email: 'collector@example.com', city: 'Hà Nội',
  status: 'COMPLETED', returnStatus: 'NONE', subtotal: 300, shipping: 30, discount: 30, total: 300,
  refundedAmount: 0, payment: { method: 'COD', status: 'PAID' }, items: [item, { ...item, productId: 'tool', name: 'Kìm', price: 100, quantity: 1, category: 'Dụng cụ' }],
}
const range = reportWindow({ preset: 'month', bucket: 'day' }, new Date('2026-12-02T02:00Z'))
const first = new Map([[paid.email, paid.createdAt]])

describe('báo cáo quản trị', () => {
  it('dùng ngày Việt Nam và so sánh số ngày đã qua của tháng', () => {
    expect(range.start.toISOString()).toBe('2026-11-30T17:00:00.000Z')
    expect(range.previousStart.toISOString()).toBe('2026-10-31T17:00:00.000Z')
    expect(range.previousEnd.toISOString()).toBe('2026-11-02T17:00:00.000Z')
    expect(range.end.toISOString()).toBe('2026-12-02T17:00:00.000Z')
  })

  it('phân bổ khuyến mãi theo dòng, loại đơn hủy khỏi doanh số, đảo giá vốn và số lượng trả', () => {
    const cancelled = { ...paid, id: '2', status: 'CANCELLED' as const, refundedAmount: 300 }
    const returned = { ...paid, id: '3', returnStatus: 'APPROVED' as const, refundedAmount: 300 }
    const result = buildSales([paid, cancelled, returned], first, { category: 'Kit', bucket: 'day' }, range.start, range.end)
    expect(result.metrics).toMatchObject({
      gross: 400, net: 180, cost: 80, profit: 100, units: 2, orders: 2, cancellations: 1, returns: 1, customers: 1,
    })
    expect(result.timeline).toHaveLength(2)
    expect(result.products[0]).toMatchObject({ name: 'Kit', net: 180, units: 2 })
  })

  it('giữ số đơn hoàn thành và bỏ chuyển khoản demo chưa thanh toán khỏi số liệu tài chính', () => {
    const unpaid = { ...paid, id: '2', email: 'bank@example.com', payment: { method: 'BANK', status: 'PENDING' } }
    const paidBank = { ...paid, id: '3', payment: { method: 'BANK', status: 'PAID' } }
    const result = buildSales([paid, unpaid, paidBank], first, { bucket: 'day' }, range.start, range.end)
    expect(result.metrics).toMatchObject({
      allOrders: 3, orders: 3, paidOrders: 2, customers: 1, gross: 600, net: 540, cost: 240, profit: 300, aov: 270,
    })
    expect(result.statuses).toEqual([{ name: 'COMPLETED', count: 3 }])
    expect(result.customers).toEqual([{ name: paid.email, orders: 2, net: 540 }])
  })

  it('hiển thị chi phí và lợi nhuận chưa xác định khi thiếu giá vốn tại thời điểm bán', () => {
    const legacy = { ...paid, items: [{ ...item, costPrice: null }], subtotal: 200, discount: 0 }
    expect(buildSales([legacy], first, { bucket: 'day' }, range.start, range.end).metrics)
      .toMatchObject({ cost: null, profit: null, unknownCostUnits: 2, net: 200 })
  })
})
