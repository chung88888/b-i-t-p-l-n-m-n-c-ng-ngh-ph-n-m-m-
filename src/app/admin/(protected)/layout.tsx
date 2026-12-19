import type { ReactNode } from 'react'
import { AdminShell } from '@/components/admin/shell'
import { db } from '@/lib/db'
import { adminPageUser } from '@/services/admin-portal/access'

export const dynamic = 'force-dynamic'

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const user = await adminPageUser()
  const [newOrders, returns, reviews, inventory] = await Promise.all([
    db.order.count({ where: { status: 'PENDING' } }),
    db.order.count({ where: { returnStatus: 'REQUESTED' } }),
    db.review.count({ where: { visible: false } }),
    db.$queryRaw<{ low: number; out: number }[]>`
      SELECT count(*) FILTER (WHERE i.stock > 0 AND i.stock <= p."lowStockThreshold")::int AS low,
        count(*) FILTER (WHERE coalesce(i.stock, 0) = 0)::int AS out
      FROM "Product" p LEFT JOIN "Inventory" i ON i."productId" = p.id WHERE p.active
    `,
  ])
  return <AdminShell name={user.name} notifications={[
    { label: 'Đơn chờ xác nhận', href: '/admin/orders?filter=PENDING', count: newOrders },
    { label: 'Yêu cầu trả hàng', href: '/admin/orders?filter=return', count: returns },
    { label: 'Đánh giá đang ẩn', href: '/admin/reviews?filter=no', count: reviews },
    { label: 'SKU sắp hết', href: '/admin/inventory?filter=low', count: inventory[0].low },
    { label: 'SKU hết hàng', href: '/admin/inventory?filter=out', count: inventory[0].out },
  ]}>{children}</AdminShell>
}
