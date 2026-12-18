'use client'

import Link from 'next/link'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, Pencil, Plus } from 'lucide-react'
import { statuses, type Article, type Banner, type Category, type Coupon, type Order, type Product, type Snapshot } from '@/types/forge'
import { localDate, money, normalize } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { mutate } from './api'
import { useForge } from './forge-provider'

const views = [['overview', 'Tổng quan'], ['product', 'Sản phẩm'], ['order', 'Đơn hàng'], ['customer', 'Khách hàng'], ['category', 'Danh mục'], ['coupon', 'Mã giảm giá'], ['article', 'Bài viết'], ['banner', 'Banner'], ['reviews', 'Đánh giá']] as const
type View = (typeof views)[number][0]
type Editable = 'product' | 'category' | 'coupon' | 'article' | 'banner'
type RecordData = Product | Category | Coupon | Article | Banner
type Work = (action: string, data: Record<string, unknown>, message: string) => Promise<boolean>

const labels: Record<Editable, string> = { product: 'sản phẩm', category: 'danh mục', coupon: 'mã giảm giá', article: 'bài viết', banner: 'banner' }
const editFields = {
  product: ['name', 'grade', 'series', 'brand', 'category', 'price', 'oldPrice', 'stock', 'images', 'model', 'scale', 'height', 'difficulty', 'detail', 'hours', 'description', 'accessories', 'active', 'preorder'],
  category: ['name'], coupon: ['code', 'percent', 'active'], article: ['title', 'body', 'type'], banner: ['title', 'image', 'href'],
} as const
const fieldLabels: Record<string, string> = { name: 'Tên', grade: 'Grade', series: 'Series', brand: 'Thương hiệu', category: 'Danh mục', price: 'Giá bán (₫)', oldPrice: 'Giá cũ (₫)', stock: 'Tồn kho', images: 'Đường dẫn ảnh, mỗi ảnh một dòng', model: 'Mô hình 3D (demo hoặc /models/*.glb)', scale: 'Tỷ lệ', height: 'Chiều cao (cm)', difficulty: 'Độ khó', detail: 'Độ chi tiết', hours: 'Thời gian lắp', description: 'Mô tả', accessories: 'Phụ kiện đi kèm', active: 'Hoạt động', preorder: 'Đặt trước', code: 'Mã', percent: 'Phần trăm giảm giá', title: 'Tiêu đề', body: 'Nội dung', type: 'Loại bài', image: 'Đường dẫn ảnh', href: 'Liên kết' }
const numberFields = ['price', 'oldPrice', 'stock', 'height', 'difficulty', 'detail', 'percent']
const longFields = ['images', 'description', 'accessories', 'body']
const checkFields = ['active', 'preorder']

function Table({ labels, children }: { labels: string[]; children: ReactNode }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Bảng quản trị"><table><thead><tr>{labels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}

function Overview({ snapshot }: { snapshot: Snapshot }) {
  const [period, setPeriod] = useState<'day' | 'month' | 'year' | 'grade'>('day')
  const completed = snapshot.orders.filter(order => order.status === 'Hoàn thành')
  const revenue = completed.reduce((sum, order) => sum + order.total, 0)
  const low = [...snapshot.products].filter(product => product.active && product.stock <= 5).sort((a, b) => a.stock - b.stock)
  const top = [...snapshot.products].filter(product => product.sold > 0).sort((a, b) => b.sold - a.sold).slice(0, 6)
  const recent = [...snapshot.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)
  const totals = new Map<string, number>()
  const grades = new Map(snapshot.products.map(product => [product.id, product.grade || product.category]))
  const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' })
  for (const order of completed) {
    if (period === 'grade') {
      for (const line of order.items) {
        const grade = grades.get(line.productId) || 'Khác'
        totals.set(grade, (totals.get(grade) ?? 0) + line.price * line.quantity)
      }
    } else {
      const date = dateFormat.format(new Date(order.createdAt)).slice(0, period === 'year' ? 4 : period === 'month' ? 7 : 10)
      totals.set(date, (totals.get(date) ?? 0) + order.total)
    }
  }
  const data = [...totals].sort(([a], [b]) => a.localeCompare(b, 'vi')).map(([name, value]) => ({ name, value }))
  const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format

  return <div className="stack"><dl className="metric-grid"><div><dt>Doanh thu đơn hoàn thành</dt><dd>{money(revenue)}</dd></div><div><dt>Đơn hàng</dt><dd>{snapshot.orders.length}</dd></div><div><dt>Sản phẩm đang bán</dt><dd>{snapshot.products.filter(product => product.active).length}</dd></div><div><dt>Khách hàng</dt><dd>{snapshot.customers.length}</dd></div></dl>
    <section className="panel stack"><div className="split"><h2>Doanh thu</h2><select aria-label="Nhóm doanh thu" value={period} onChange={event => setPeriod(event.target.value as typeof period)}><option value="day">Theo ngày</option><option value="month">Theo tháng</option><option value="year">Theo năm</option><option value="grade">Theo grade</option></select></div><p>{period === 'grade' ? 'Giá trị sản phẩm trong đơn hoàn thành trước giảm giá và giao hàng.' : 'Tổng tiền đơn hoàn thành theo ngày đặt hàng.'}</p>
      {data.length > 0 ? <><div className="revenue-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} accessibilityLayer><CartesianGrid stroke="#303b4a" vertical={false} /><XAxis dataKey="name" tick={{ fill: '#d0d9e5', fontSize: 12 }} /><YAxis tickFormatter={compact} tick={{ fill: '#d0d9e5', fontSize: 12 }} /><Tooltip formatter={value => money(Number(value))} contentStyle={{ background: '#111720', border: '1px solid #526070', color: '#fff' }} /><Bar dataKey="value" name="Doanh thu" fill="#e63946" isAnimationActive={false} /></BarChart></ResponsiveContainer></div><details><summary>Xem dữ liệu doanh thu</summary><Table labels={['Nhóm', 'Doanh thu']}>{data.map(item => <tr key={item.name}><th scope="row">{item.name}</th><td>{money(item.value)}</td></tr>)}</Table></details></> : <p>Chưa có đơn hàng hoàn thành.</p>}
    </section>
    <div className="columns admin-overview"><section className="panel stack"><h2>Sắp hết hàng</h2><p>Sản phẩm đang bán còn tối đa 5 sản phẩm trong kho.</p><ul className="summary-lines">{low.slice(0, 10).map(product => <li key={product.id}><span>{product.name}</span><strong>{product.stock}</strong></li>)}</ul>{!low.length && <p>Không có sản phẩm tồn kho thấp.</p>}</section><section className="panel stack"><h2>Bán chạy</h2><ul className="summary-lines">{top.map(product => <li key={product.id}><span>{product.name}</span><strong>{product.sold} đã bán</strong></li>)}</ul>{!top.length && <p>Chưa có sản phẩm đã bán.</p>}</section></div>
    <section className="panel stack"><h2>Đơn hàng gần đây</h2>{recent.length ? <Table labels={['Mã đơn', 'Khách hàng', 'Ngày', 'Trạng thái', 'Tổng tiền']}>{recent.map(order => <tr key={order.id}><td>{order.id}</td><td>{order.name}</td><td>{localDate(new Date(order.createdAt))}</td><td>{order.status}</td><td>{money(order.total)}</td></tr>)}</Table> : <p>Chưa có đơn hàng.</p>}</section>
  </div>
}

function Editor({ type, record, categories, busy, error, close, save }: { type: Editable; record?: RecordData; categories: Category[]; busy: boolean; error: string; close: () => void; save: (data: Record<string, unknown>) => void }) {
  const values = (record ?? {}) as Record<string, unknown>
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const raw = new FormData(event.currentTarget)
    const data: Record<string, unknown> = record ? { id: record.id } : {}
    for (const key of editFields[type]) {
      const value = String(raw.get(key) ?? '').trim()
      if (key === 'images') data[key] = value.split(/\r?\n/).map(image => image.trim()).filter(Boolean)
      else if (checkFields.includes(key)) data[key] = raw.has(key)
      else if (key === 'oldPrice') data[key] = value === '' ? null : Number(value)
      else if (key === 'model') data[key] = value || null
      else if (numberFields.includes(key)) data[key] = Number(value)
      else data[key] = value
    }
    save(data)
  }
  return <Dialog title={`${record ? 'Sửa' : 'Thêm'} ${labels[type]}`} onClose={() => { if (!busy) close() }}><form className="stack" onSubmit={submit}><div className="form-grid admin-edit-grid">{editFields[type].map(key => {
    const value = values[key]
    if (checkFields.includes(key)) return <label className="check-label" key={key}><input name={key} type="checkbox" defaultChecked={typeof value === 'boolean' ? value : key === 'active'} />{fieldLabels[key]}</label>
    if (key === 'type') return <label key={key}>{fieldLabels[key]}<select name={key} defaultValue={String(value ?? 'guide')}><option value="guide">Hướng dẫn</option><option value="news">Tin tức</option></select></label>
    if (key === 'category') return <label key={key}>{fieldLabels[key]}<select name={key} defaultValue={String(value ?? 'Mô hình')}>{[...new Set(['Mô hình', ...categories.map(category => category.name), ...(value ? [String(value)] : [])])].map(name => <option key={name}>{name}</option>)}</select></label>
    if (longFields.includes(key)) return <label key={key} className="full-field">{fieldLabels[key]}<textarea name={key} rows={key === 'body' ? 6 : 3} required={key === 'images' || key === 'body'} defaultValue={Array.isArray(value) ? value.join('\n') : String(value ?? '')} /></label>
    if (numberFields.includes(key)) {
      const bounded = key === 'difficulty' || key === 'detail'
      return <label key={key}>{fieldLabels[key]}<input name={key} type="number" required={key !== 'oldPrice'} min={bounded || key === 'percent' ? 1 : 0} max={bounded ? 5 : key === 'percent' ? 100 : undefined} step={key === 'height' ? 'any' : '1'} defaultValue={String(value ?? (bounded ? 1 : key === 'oldPrice' ? '' : 0))} /></label>
    }
    return <label key={key}>{fieldLabels[key]}<input name={key} required={['name', 'title', 'code', 'href', 'image', 'brand'].includes(key)} defaultValue={String(value ?? '')} /></label>
  })}</div>{error && <p className="form-error" role="alert">{error}</p>}<div className="button-row"><Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</Button><Button variant="ghost" onClick={close} disabled={busy}>Hủy</Button></div></form></Dialog>
}

function OrderManager({ orders, busy, run }: { orders: Order[]; busy: boolean; run: Work }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const shown = [...orders].filter(order => (!status || order.status === status) && normalize(`${order.id} ${order.name} ${order.email}`).includes(normalize(query.trim()))).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return <section className="stack"><div className="form-grid"><label>Tìm đơn hàng<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Mã đơn, tên hoặc email" /></label><label>Trạng thái<select value={status} onChange={event => setStatus(event.target.value)}><option value="">Tất cả</option>{statuses.map(value => <option key={value}>{value}</option>)}</select></label></div>
    {shown.length ? shown.map(order => { const index = statuses.indexOf(order.status); const next = index >= 0 && index < 4 ? statuses[index + 1] : null; return <details className="panel admin-order" key={order.id}><summary><span>{order.name}</span><span>{localDate(new Date(order.createdAt))}</span><span className="badge">{order.status}</span><strong>{money(order.total)}</strong></summary><div className="stack order-details"><div><p>Mã đơn {order.id}</p><p>{order.email} · {order.phone}</p><p>{order.address}, {order.city}</p><p>{order.method === 'COD' ? 'COD' : 'Chuyển khoản (thử nghiệm)'}</p>{order.note && <p>Ghi chú {order.note}</p>}</div><ul className="summary-lines">{order.items.map(item => <li key={item.productId}><span>{item.quantity} × {item.name}</span><strong>{money(item.quantity * item.price)}</strong></li>)}</ul><p>Giao hàng {money(order.shipping)} · Giảm giá {money(order.discount)}</p><div className="button-row">{next && <Button disabled={busy} onClick={() => void run('order', { id: order.id, status: next }, 'Đã cập nhật đơn hàng.')}>Chuyển sang {next.toLowerCase()}</Button>}{index >= 0 && index < 3 && <Button variant="outline" disabled={busy} onClick={() => { if (window.confirm('Hủy đơn hàng này?')) void run('order', { id: order.id, status: 'Đã hủy' }, 'Đã hủy đơn hàng.') }}>Hủy đơn</Button>}</div></div></details> }) : <p>Không có đơn hàng phù hợp.</p>}
  </section>
}

export function Admin() {
  const { snapshot, refresh, notify } = useForge()
  const [view, setView] = useState<View>('overview')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ type: Editable; record?: RecordData } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const run: Work = async (action, data, message) => {
    setPending(true)
    setError('')
    try { await mutate(action, data); await refresh(); notify(message); return true }
    catch (error) { setError((error as Error).message); return false }
    finally { setPending(false) }
  }
  function matches(value: string) { return normalize(value).includes(normalize(query.trim())) }
  function open(type: Editable, record?: RecordData) { setError(''); setEditing({ type, record }) }
  function deleteItem(action: string, id: string, name: string) {
    if (window.confirm(`Xóa ${name}?`)) void run(action, { id }, 'Đã xóa.')
  }
  if (snapshot.user?.role !== 'ADMIN') return <div className="page-shell"><h1>Quản trị</h1><p>Phiên quản trị đã kết thúc.</p></div>
  const resource = view === 'product' || view === 'category' || view === 'coupon' || view === 'article' || view === 'banner' ? view : null
  return <div className="page-shell stack admin-page"><div className="page-heading"><h1>Quản trị cửa hàng</h1><p>{snapshot.user.name}</p></div><nav aria-label="Mục quản trị" className="admin-nav">{views.map(([value, label]) => <Button key={value} variant="outline" size="small" aria-pressed={view === value} onClick={() => { setView(value); setQuery(''); setError('') }}>{label}</Button>)}</nav>
    <div className="admin-toolbar split"><h2>{views.find(([value]) => value === view)?.[1]}</h2>{resource && <Button onClick={() => open(resource)} disabled={pending}><Plus size={17} /> Thêm {labels[resource]}</Button>}</div>
    {!editing && error && <p className="form-error" role="alert">{error}</p>}
    {view !== 'overview' && view !== 'order' && <label className="admin-search">Tìm trong mục này<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>}
    {view === 'overview' && <Overview snapshot={snapshot} />}
    {view === 'order' && <OrderManager orders={snapshot.orders} busy={pending} run={run} />}
    {view === 'product' && <Table labels={['Sản phẩm', 'Grade', 'Giá', 'Tồn kho', 'Đã bán', 'Hoạt động', 'Thao tác']}>{snapshot.products.filter(product => matches(`${product.name} ${product.grade} ${product.series} ${product.category}`)).map(product => <tr key={product.id}><th scope="row">{product.name}</th><td>{product.grade || '—'}</td><td>{money(product.price)}</td><td>{product.stock}</td><td>{product.sold}</td><td>{product.active ? 'Đang bán' : 'Ngừng bán'}</td><td><div className="button-row"><Button variant="outline" size="small" disabled={pending} onClick={() => open('product', product)}><Pencil size={15} /> Sửa</Button><Button variant="outline" size="small" disabled={pending} onClick={() => { const data = Object.fromEntries(editFields.product.map(key => [key, product[key]])); void run('product', { data: { ...data, id: product.id, active: !product.active } }, product.active ? 'Đã ngừng bán sản phẩm.' : 'Đã mở bán sản phẩm.') }}>{product.active ? 'Ngừng bán' : 'Mở bán'}</Button></div></td></tr>)}</Table>}
    {view === 'category' && <Table labels={['Danh mục', 'Thao tác']}>{snapshot.categories.filter(category => matches(category.name)).map(category => <tr key={category.id}><th scope="row">{category.name}</th><td><div className="button-row"><Button variant="outline" size="small" disabled={pending} onClick={() => open('category', category)}>Sửa</Button><Button variant="ghost" size="small" disabled={pending} onClick={() => deleteItem('deleteCategory', category.id, category.name)}>Xóa</Button></div></td></tr>)}</Table>}
    {view === 'coupon' && <Table labels={['Mã', 'Giảm giá', 'Hoạt động', 'Thao tác']}>{snapshot.coupons.filter(coupon => matches(coupon.code)).map(coupon => <tr key={coupon.id}><th scope="row">{coupon.code}</th><td>{coupon.percent}%</td><td>{coupon.active ? 'Hoạt động' : 'Đã tắt'}</td><td><div className="button-row"><Button variant="outline" size="small" disabled={pending} onClick={() => open('coupon', coupon)}>Sửa</Button><Button variant="ghost" size="small" disabled={pending} onClick={() => void run('coupon', { data: { ...coupon, active: !coupon.active } }, 'Đã cập nhật mã giảm giá.')}>{coupon.active ? 'Tắt mã' : 'Bật mã'}</Button></div></td></tr>)}</Table>}
    {view === 'article' && <Table labels={['Tiêu đề', 'Loại bài', 'Thao tác']}>{snapshot.articles.filter(article => matches(article.title)).map(article => <tr key={article.id}><th scope="row">{article.title}</th><td>{article.type === 'guide' ? 'Hướng dẫn' : 'Tin tức'}</td><td><div className="button-row"><Button variant="outline" size="small" disabled={pending} onClick={() => open('article', article)}>Sửa</Button><Button variant="ghost" size="small" disabled={pending} onClick={() => deleteItem('deleteArticle', article.id, article.title)}>Xóa</Button></div></td></tr>)}</Table>}
    {view === 'banner' && <Table labels={['Tiêu đề', 'Liên kết', 'Thao tác']}>{snapshot.banners.filter(banner => matches(banner.title)).map(banner => <tr key={banner.id}><th scope="row">{banner.title}</th><td>{banner.href}</td><td><div className="button-row"><Button variant="outline" size="small" disabled={pending} onClick={() => open('banner', banner)}>Sửa</Button><Button variant="ghost" size="small" disabled={pending} onClick={() => deleteItem('deleteBanner', banner.id, banner.title)}>Xóa</Button></div></td></tr>)}</Table>}
    {view === 'customer' && <Table labels={['Tên', 'Email', 'Số điện thoại', 'Trạng thái', 'Thao tác']}>{snapshot.customers.filter(customer => matches(`${customer.name} ${customer.email} ${customer.phone}`)).map(customer => <tr key={customer.id}><th scope="row">{customer.name}</th><td>{customer.email}</td><td>{customer.phone || '—'}</td><td>{customer.disabled ? 'Đã khóa' : 'Hoạt động'}</td><td><Button variant="outline" size="small" disabled={pending || snapshot.user?.id === customer.id} onClick={() => void run('customer', { id: customer.id, disabled: !customer.disabled }, 'Đã cập nhật tài khoản.')}>{customer.disabled ? 'Mở khóa' : 'Khóa tài khoản'}</Button></td></tr>)}</Table>}
    {view === 'reviews' && <Table labels={['Sản phẩm', 'Người viết', 'Điểm', 'Nội dung', 'Hiển thị', 'Thao tác']}>{snapshot.reviews.filter(review => matches(`${review.name} ${review.body} ${snapshot.products.find(product => product.id === review.productId)?.name ?? ''}`)).map(review => <tr key={review.id}><td><Link className="text-link" href={`/san-pham/${review.productId}`}>{snapshot.products.find(product => product.id === review.productId)?.name ?? review.productId} <ArrowUpRight size={12} className="inline" /></Link></td><th scope="row">{review.name}</th><td>{review.rating}/5</td><td>{review.body}</td><td>{review.visible ? 'Đang hiện' : 'Đã ẩn'}</td><td><Button variant="outline" size="small" disabled={pending} onClick={() => void run('moderate', { id: review.id, visible: !review.visible }, 'Đã cập nhật đánh giá.')}>{review.visible ? 'Ẩn' : 'Hiện'}</Button></td></tr>)}</Table>}
    {editing && <Editor type={editing.type} record={editing.record} categories={snapshot.categories} busy={pending} error={error} close={() => { setEditing(null); setError('') }} save={data => void run(editing.type, { data }, `Đã lưu ${labels[editing.type]}.`).then(ok => { if (ok) setEditing(null) })} />}
  </div>
}
