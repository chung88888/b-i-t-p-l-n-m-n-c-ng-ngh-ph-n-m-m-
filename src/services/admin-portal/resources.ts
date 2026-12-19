import { type Prisma } from '@prisma/client'
import { z } from 'zod'
import { db } from '../../lib/db'
import { allowedTransition } from '../commerce-rules'
import { orderStatuses, productInclude, toProduct } from '../mappers'
import type { Section } from '../../components/admin/navigation'

export const listQuery = z.object({
  q: z.string().trim().max(160).default(''),
  filter: z.string().trim().max(120).default(''),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
})
export const pageSize = 15
export const exportLimit = 10_000
export type Cell = string | number | null
export type RowAction = { label: string; payload: Record<string, unknown>; confirm?: string }
export type Row = {
  id: string; cells: Cell[]; photo?: string; edit?: Record<string, unknown>; actions?: RowAction[];
  details?: { label: string; values: string[] }[]
}
export type Resource = {
  columns: string[]; rows: Row[]; count: number; filters?: { value: string; label: string }[]
  editor?: string; create?: boolean
}
const statusOptions = Object.entries(orderStatuses).map(([value, label]) => ({ value, label }))
const yesNo = (yes: string, no: string) => [{ value: 'yes', label: yes }, { value: 'no', label: no }]
const date = (value: Date) => new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
}).format(value)
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
const returns = { NONE: 'Không có', REQUESTED: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Đã từ chối' }
const find = (text: string) => ({ contains: text, mode: 'insensitive' as const })
const newest = [{ createdAt: 'desc' as const }, { id: 'desc' as const }]
const alphabetical = [{ name: 'asc' as const }, { id: 'asc' as const }]
const remove = (action: string, id: string, label: string) => ({ label: 'Xóa', payload: { action, id }, confirm: `Xóa ${label}?` })
const flag = (filter: string) => filter === 'yes' ? true : filter === 'no' ? false : undefined
const movementLabels = { ADJUSTMENT: 'Điều chỉnh', ORDER: 'Xuất đơn', CANCELLATION: 'Nhập do hủy', RETURN: 'Nhập hàng trả' }

export async function getResource(
  section: Section | 'flash-sales', { q, filter, page }: z.infer<typeof listQuery>, exportIds?: string[],
): Promise<Resource> {
  const text = find(q)
  const selected = exportIds?.length ? { in: exportIds } : undefined
  const paging = exportIds ? { take: exportLimit, skip:0 } : { take: pageSize, skip: (page - 1) * pageSize }
  if (section === 'flash-sales') {
    const where = { id: selected, ...(q && { OR: [{ name: text }, { sku: text }] }) }
    const [count, products] = await Promise.all([
      db.product.count({where}), db.product.findMany({where,...paging,orderBy:alphabetical,include:{flashSale:true}})
    ])
    const local = (d:Date) => new Date(d.getTime()+25200000).toISOString().slice(0,16)
    return { count, editor:'flashSale', columns:['Sản phẩm','SKU','Giá bán','Giá flash sale','Bắt đầu','Kết thúc'],
      rows:products.map(({id,name,sku,price,flashSale:sale})=>({
        id, cells:[name,sku,price,sale?.price??null,sale&&date(sale.startsAt),sale&&date(sale.endsAt)],
        edit:{id,name,...(sale&&{price:sale.price,startsAt:local(sale.startsAt),endsAt:local(sale.endsAt)})},
        actions:sale?[{label:'Gỡ lịch',confirm:'Gỡ lịch flash sale?',payload:{action:'flashSale',productId:id,sale:null}}]:[]
      })) }
  }
  if (section === 'products' || section === 'inventory' || section === 'models') {
    const inventoryIds = section === 'inventory' && (filter === 'low' || filter === 'out')
      ? await db.$queryRaw<{ id: string }[]>`
          SELECT p.id FROM "Product" p LEFT JOIN "Inventory" i ON i."productId" = p.id
          WHERE CASE WHEN ${filter} = 'out' THEN coalesce(i.stock, 0) = 0
            ELSE i.stock > 0 AND i.stock <= p."lowStockThreshold" END
        ` : null
    const where: Prisma.ProductWhereInput = {
      AND: [{ id: selected }, ...(inventoryIds ? [{ id: { in: inventoryIds.map(row => row.id) } }] : [])],
      ...(q && { OR: [{ name: text }, { sku: text }, { brand: { name: text } }, { category: { name: text } }] }),
      ...(section === 'products' && { active: flag(filter) }),
      ...(section === 'models' && filter === 'yes' && { model: { isNot: null } }),
      ...(section === 'models' && filter === 'no' && { model: { is: null } }),
    }
    const [count, records] = await Promise.all([
      db.product.count({ where }),
      db.product.findMany({ where, ...paging, orderBy: alphabetical, include: {
        ...productInclude,
        inventoryMovements: { take: 20, orderBy: newest },
        priceHistory: { take: 20, orderBy: newest },
      } }),
    ])
    const rows = records.map(record => {
      const product = toProduct({...record,flashSale:null}, 0)
      const row = { id: record.id }
      if (section === 'inventory') return {
        ...row, cells: [product.name, record.sku, product.stock, record.lowStockThreshold, product.sold,
          product.stock === 0 ? 'Hết hàng' : product.stock <= record.lowStockThreshold ? 'Sắp hết' : 'Đủ hàng'],
        edit: { id: record.id, name: product.name },
        details: [{ label: '20 biến động mới nhất', values: record.inventoryMovements.map(item =>
          `${date(item.createdAt)} · ${movementLabels[item.reason]} · ${item.delta > 0 ? '+' : ''}${item.delta} → ${item.balance}${item.orderId ? ` · Đơn ${item.orderId}` : ''}${item.actorId ? ` · ${item.actorId}` : ''}`) }],
      }
      if (section === 'models') return {
        ...row, cells: [product.name, record.sku, product.model, product.model ? 'Có mô hình' : 'Chưa có mô hình'],
        edit: { id: record.id, name: product.name, path: product.model },
      }
      return {
        ...row, cells: [product.name, record.sku, product.category, product.brand, product.price, record.costPrice, product.stock,
          product.active ? (product.preorder ? 'Đặt trước' : 'Đang bán') : 'Ngừng bán'],
        edit: { ...product, sku: record.sku, costPrice: record.costPrice, lowStockThreshold: record.lowStockThreshold },
        actions: [{ label: product.active ? 'Ngừng bán' : 'Mở bán', payload: { action: 'setProductActive', id: record.id, active: !product.active } }],
        details: [{ label: '20 lần đổi giá mới nhất', values: record.priceHistory.map(item =>
          `${date(item.createdAt)} · ${money(item.oldPrice)} → ${money(item.newPrice)}${item.actorId ? ` · ${item.actorId}` : ''}`) }],
      }
    })
    if (section === 'inventory') return { columns: ['Sản phẩm', 'SKU', 'Tồn kho', 'Ngưỡng', 'Đã bán', 'Tình trạng'],
      rows, count, editor: 'adjustStock', filters: [{ value: 'low', label: 'Sắp hết' }, { value: 'out', label: 'Hết hàng' }] }
    if (section === 'models') return { columns: ['Sản phẩm', 'SKU', 'Tệp GLB', 'Tình trạng'], rows, count, editor: 'model', filters: yesNo('Có mô hình', 'Chưa có mô hình') }
    return { columns: ['Sản phẩm', 'SKU', 'Danh mục', 'Thương hiệu', 'Giá bán', 'Giá vốn', 'Tồn kho', 'Tình trạng'],
      rows, count, editor: 'product', create: true, filters: yesNo('Đang bán', 'Ngừng bán') }
  }

  if (section === 'orders') {
    const status = statusOptions.find(option => option.value === filter)?.value as keyof typeof orderStatuses | undefined
    const where: Prisma.OrderWhereInput = {
      id: selected, status, ...(filter === 'return' && { returnStatus: 'REQUESTED' }),
      ...(q && { OR: [{ id: text }, { name: text }, { email: text }, { phone: text }] }),
    }
    const [count, records] = await Promise.all([
      db.order.count({ where }), db.order.findMany({ where, ...paging, orderBy: newest,
        include: { items: true, events: { orderBy: newest }, payment: true } }),
    ])
    return {
      columns: ['Mã đơn', 'Khách hàng', 'Ngày đặt', 'Thanh toán', 'Tổng tiền', 'Trạng thái', 'Trả hàng'],
      filters: [...statusOptions, { value: 'return', label: 'Chờ duyệt trả hàng' }], count,
      rows: records.map(order => ({
        id: order.id, cells: [order.id, order.name, date(order.createdAt), order.payment?.method ?? null,
          order.total, orderStatuses[order.status], returns[order.returnStatus]],
        actions: [
          ...(Object.keys(orderStatuses) as (keyof typeof orderStatuses)[]).filter(status => allowedTransition(order.status, status))
            .map(status => ({
              label: status === 'CANCELLED' ? 'Hủy đơn' : `Chuyển sang ${orderStatuses[status].toLowerCase()}`,
              payload: { action: 'order', id: order.id, status: orderStatuses[status] },
              confirm: status === 'CANCELLED' ? 'Xác nhận hủy đơn và nhập lại hàng?' : undefined,
            })),
          ...(order.returnStatus === 'REQUESTED' ? [
            { label: 'Duyệt trả hàng', payload: { action: 'resolveReturn', id: order.id, decision: 'APPROVED' },
              confirm: 'Xác nhận đã nhận hàng trả và ghi khoản hoàn tiền nếu đơn đã thanh toán?' },
            { label: 'Từ chối trả hàng', payload: { action: 'resolveReturn', id: order.id, decision: 'REJECTED' },
              confirm: 'Từ chối yêu cầu trả hàng này?' },
          ] : []),
        ],
        details: [
          { label: 'Người nhận và giao hàng', values: [
            `${order.email} · ${order.phone}`, [order.address, order.ward, order.city].filter(Boolean).join(', '),
            `${order.deliveryMethod} · Phí ${money(order.shipping)} · Giảm ${money(order.discount)}`, order.note,
          ].filter(Boolean) },
          { label: 'Sản phẩm', values: order.items.map(item => `${item.quantity} × ${item.name} · ${money(item.price * item.quantity)}`) },
          { label: 'Trả hàng', values: [returns[order.returnStatus], order.returnReason, `Hoàn tiền ${money(order.refundedAmount)}`].filter((value): value is string => Boolean(value)) },
          { label: 'Lịch sử trạng thái', values: order.events.map(event => `${date(event.createdAt)} · ${orderStatuses[event.status]}${event.returnStatus ? ` · ${returns[event.returnStatus]}` : ''}${event.actorId ? ` · ${event.actorId}` : ''}`) },
        ],
      })),
    }
  }

  if (section === 'categories' || section === 'brands') {
    const where = { id: selected, ...(q && { name: text }) }
    const category = section === 'categories'
    const args = { where, ...paging, orderBy: alphabetical, include: { _count: { select: { products: true } } } } as const
    const [count, records] = await (category
      ? Promise.all([db.category.count({ where }), db.category.findMany(args)])
      : Promise.all([db.brand.count({ where }), db.brand.findMany(args)]))
    return { columns: [category ? 'Danh mục' : 'Thương hiệu', 'Sản phẩm'], count, create: true, editor: category ? 'category' : 'brand',
      rows: records.map(({ id, name, _count }) => ({ id, cells: [name, _count.products], edit: { id, name },
        actions: _count.products ? [] : [remove(category ? 'deleteCategory' : 'deleteBrand', id, name)] })) }
  }

  if (section === 'promotions') {
    const where = { id: selected, ...(q && { code: text }), active: flag(filter) }
    const [count, records] = await Promise.all([
      db.coupon.count({ where }), db.coupon.findMany({ where, ...paging, orderBy: newest, include: { _count: { select: { orders: true } } } }),
    ])
    return { columns: ['Mã giảm giá', 'Giảm (%)', 'Lượt áp dụng', 'Trạng thái'], count, editor: 'coupon', create: true,
      filters: yesNo('Đang hoạt động', 'Đã tắt'),
      rows: records.map(({ id, code, percent, active, _count }) => ({ id, cells: [code, percent, _count.orders, active ? 'Đang hoạt động' : 'Đã tắt'],
        edit: { id, code, percent, active }, actions: [{ label: active ? 'Tắt mã' : 'Bật mã', payload: { action: 'coupon', data: { id, code, percent, active: !active } } }] })) }
  }

  if (section === 'customers') {
    const where = { id: selected, role: 'CUSTOMER' as const, disabled: flag(filter),
      ...(q && { OR: [{ name: text }, { email: text }, { phone: text }] }) }
    const [count, records] = await Promise.all([
      db.user.count({ where }), db.user.findMany({ where, ...paging, orderBy: newest,
        select: { id: true, name: true, email: true, phone: true, disabled: true, loyaltyPoints: true, _count: { select: { orders: true } } } }),
    ])
    return { columns: ['Khách hàng', 'Email', 'Điện thoại', 'Đơn hàng', 'Điểm', 'Trạng thái'], count,
      filters: yesNo('Đã khóa', 'Hoạt động'),
      rows: records.map(user => ({ id: user.id, cells: [user.name, user.email, user.phone, user._count.orders, user.loyaltyPoints,
        user.disabled ? 'Đã khóa' : 'Hoạt động'], actions: [{ label: user.disabled ? 'Mở khóa' : 'Khóa tài khoản',
        payload: { action: 'customer', id: user.id, disabled: !user.disabled },
        confirm: user.disabled ? undefined : `Khóa tài khoản ${user.email}?` }] })) }
  }

  if (section === 'reviews') {
    const where = { id: selected, visible: flag(filter), ...(q && { OR: [{ body: text }, { user: { name: text } }, { product: { name: text } }] }) }
    const [count, records] = await Promise.all([
      db.review.count({ where }), db.review.findMany({ where, ...paging, orderBy: newest,
        include: { photo:{select:{reviewId:true}}, user: { select: { name: true } }, product: { select: { name: true } } } }),
    ])
    return { columns: ['Sản phẩm', 'Người viết', 'Điểm', 'Nội dung', 'Trạng thái'], count,
      filters: yesNo('Đang hiện', 'Đã ẩn'),
      rows: records.map(review => ({ id: review.id, photo:review.photo ? '/api/reviews/'+encodeURIComponent(review.id)+'/photo':undefined, cells: [review.product.name, review.user.name, review.rating, review.body,
        review.visible ? 'Đang hiện' : 'Đã ẩn'], actions: [{ label: review.visible ? 'Ẩn' : 'Hiện',
        payload: { action: 'moderate', id: review.id, visible: !review.visible } }] })) }
  }

  if (section === 'articles') {
    const type = filter === 'guide' || filter === 'news' ? filter : undefined
    const where: Prisma.ArticleWhereInput = { id: selected, type, ...(q && { title: text }) }
    const [count, records] = await Promise.all([
      db.article.count({ where }), db.article.findMany({ where, ...paging, orderBy: newest }),
    ])
    return { columns: ['Tiêu đề', 'Thể loại', 'Cập nhật'], count, editor: 'article', create: true,
      filters: [{ value: 'guide', label: 'Hướng dẫn' }, { value: 'news', label: 'Tin tức' }],
      rows: records.map(({ id, title, type, body, updatedAt }) => ({ id, cells: [title, type === 'guide' ? 'Hướng dẫn' : 'Tin tức', date(updatedAt)],
        edit: { id, title, type, body }, actions: [remove('deleteArticle', id, title)] })) }
  }

  if (section === 'banners') {
    const where = { id: selected, ...(q && { OR: [{ title: text }, { href: text }] }) }
    const [count, records] = await Promise.all([
      db.banner.count({ where }), db.banner.findMany({ where, ...paging, orderBy: newest }),
    ])
    return { columns: ['Tiêu đề', 'Ảnh', 'Liên kết'], count, editor: 'banner', create: true,
      rows: records.map(({ id, title, image, href }) => ({ id, cells: [title, image, href],
        edit: { id, title, image, href }, actions: [remove('deleteBanner', id, title)] })) }
  }

  const where = { id: selected, ...(q && { OR: [{ targetId: text }, { action: text }, { actorId: text }] }) }
  const [count, records] = await Promise.all([
    db.auditLog.count({ where }), db.auditLog.findMany({ where, ...paging, orderBy: newest }),
  ])
  return { columns: ['Thời điểm', 'Người thao tác', 'Hành động', 'Đối tượng', 'Mã đối tượng'], count,
    rows: records.map(log => ({ id: log.id, cells: [date(log.createdAt), log.actorId, log.action, log.targetType, log.targetId] })) }
}

export async function catalogOptions() {
  const [categories, brands, grades, series] = await Promise.all([
    db.category.findMany({ orderBy: alphabetical, select: { name: true } }),
    db.brand.findMany({ orderBy: alphabetical, select: { name: true } }),
    db.grade.findMany({ orderBy: alphabetical, select: { name: true } }),
    db.series.findMany({ orderBy: alphabetical, select: { name: true } }),
  ])
  return { categories, brands, grades, series }
}
export type CatalogOptions = Awaited<ReturnType<typeof catalogOptions>>
