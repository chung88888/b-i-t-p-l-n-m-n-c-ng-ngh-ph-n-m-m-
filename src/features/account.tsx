'use client'

import Link from 'next/link'
import { signIn, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { Address, Order } from '@/types/forge'
import { deliveryLabels, returnLabels } from '@/types/forge'
import { localDate, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ProductCard } from '@/components/product-card'
import { useForge } from './forge-provider'
import { mutate } from './api'
import { AddressLocation, addressLocation } from './commerce-address'
import styles from './commerce.module.css'

function fields(form: HTMLFormElement) {
  return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)]))
}

function paymentStatus(status: Order['paymentStatus']) {
  return status === 'PAID' ? 'Đã thanh toán' : status === 'CANCELLED' ? 'Đã hủy thanh toán' : 'Chờ thanh toán'
}

function OrderRow({ order }: { order: Order }) {
  const { refresh, notify, busy } = useForge()
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [returning, setReturning] = useState(false)
  const router = useRouter()

  async function act(action: 'reorder' | 'requestReturn' | 'cancelOrder', reason?: string) {
    setWorking(true)
    setError('')
    try {
      const result = await mutate<{ unavailable?: number }>(action, { id: order.id, reason })
      await refresh()
      setReturning(false)
      if (action === 'reorder') {
        notify(result.unavailable ? `Đã thêm các sản phẩm còn hàng. Có ${result.unavailable} sản phẩm không thể thêm.` : 'Đã thêm sản phẩm vào giỏ.')
        router.push('/gio-hang')
      }
    } catch (error) { setError((error as Error).message) }
    finally { setWorking(false) }
  }

  return <details>
    <summary><span>{localDate(new Date(order.createdAt))}</span><span className="badge">{order.status}</span><strong>{money(order.total)}</strong></summary>
    <div className="stack order-details">
      <p>Mã đơn <strong>{order.id}</strong></p>
      <p>{order.name} · {order.phone}</p>
      <p>{[order.address, order.ward, order.city].filter(Boolean).join(', ')} · {deliveryLabels[order.deliveryMethod]}</p>
      <p>{order.method === 'BANK' ? 'Chuyển khoản (thử nghiệm)' : 'Thanh toán khi nhận hàng'} · {paymentStatus(order.paymentStatus)}</p>
      {order.note && <p>Ghi chú {order.note}</p>}
      <ul className="summary-lines">{order.items.map(item => <li key={item.productId}>
        <span>{item.quantity} × <Link href={`/san-pham/${item.productId}`}>{item.name}</Link></span>
        <strong>{money(item.price * item.quantity)}</strong>
      </li>)}</ul>
      <p>Phí giao hàng {money(order.shipping)} · Giảm giá {money(order.discount)}</p>
      {order.returnStatus !== 'NONE' && <p>{returnLabels[order.returnStatus]}</p>}
      {!!order.refundedAmount && <p>Tiền hoàn ghi nhận {money(order.refundedAmount)}</p>}
      {!!order.events.length && <section className="stack"><h3>Tiến trình đơn hàng</h3>
        <ol className={styles.timeline}>{order.events.map((event, index) => <li key={`${event.createdAt}-${index}`}>
          <time dateTime={event.createdAt}>{localDate(new Date(event.createdAt))}</time> · {event.returnStatus ? returnLabels[event.returnStatus] : event.status}
        </li>)}</ol>
      </section>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="button-row">
        <Button variant="outline" disabled={working || busy} onClick={() => void act('reorder')}>Mua lại</Button>
        {order.canCancel && <Button variant="outline" disabled={working} onClick={() => {
          if (window.confirm('Bạn muốn hủy đơn hàng này?')) void act('cancelOrder')
        }}>Hủy đơn hàng</Button>}
        {order.canReturn && <Button variant="outline" disabled={working} onClick={() => setReturning(!returning)} aria-expanded={returning}>Yêu cầu trả hàng</Button>}
      </div>
      {returning && <form className="stack" onSubmit={event => {
        event.preventDefault()
        void act('requestReturn', String(new FormData(event.currentTarget).get('reason') ?? '').trim())
      }}>
        <label>Lý do trả hàng<textarea name="reason" required maxLength={1000} rows={3} /></label>
        <Button type="submit" disabled={working}>Gửi yêu cầu trả hàng</Button>
      </form>}
    </div>
  </details>
}

export function Orders({ orders }: { orders: Order[] }) {
  return orders.length ? <div className="order-history">{[...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(order => <OrderRow key={order.id} order={order} />)}</div> : <p>Bạn chưa đặt đơn hàng nào.</p>
}

function AddressEditor({ address, geocoding, saving, onSubmit, onClose, error }: {
  address?: Address
  geocoding: boolean
  saving: boolean
  onSubmit: (data: Omit<Address, 'id'>) => void
  onClose: () => void
  error?: string
}) {
  const [location, setLocation] = useState(() => addressLocation(address))
  return <form className="stack" onSubmit={event => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    onSubmit({ ...location, name: String(data.get('name') ?? ''), phone: String(data.get('phone') ?? '') })
  }}>
    <div className="form-grid">
      <label>Người nhận<input name="name" required autoComplete="name" defaultValue={address?.name} maxLength={120} /></label>
      <label>Số điện thoại<input name="phone" required type="tel" autoComplete="tel" defaultValue={address?.phone} maxLength={24} /></label>
    </div>
    <AddressLocation value={location} onChange={setLocation} geocoding={geocoding} />
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="button-row">
      <Button type="submit" disabled={saving}>Lưu địa chỉ</Button>
      <Button type="button" variant="ghost" disabled={saving} onClick={onClose}>Hủy</Button>
    </div>
  </form>
}

function RestockPreferences() {
  const { snapshot, refresh, notify } = useForge()
  const subscriptions = snapshot.restockSubscriptions ?? []
  const available = snapshot.products.filter(product => product.active && product.stock === 0 && !subscriptions.includes(product.id))
  const subscribed = snapshot.products.filter(product => subscriptions.includes(product.id))
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)

  async function update(productId: string, subscribed: boolean) {
    setBusy(true)
    try {
      await mutate('restock', { productId, subscribed })
      await refresh()
      setSelected('')
      notify(subscribed ? 'Đã đăng ký theo dõi hàng về.' : 'Đã bỏ theo dõi sản phẩm.')
    } catch (error) { notify((error as Error).message) }
    finally { setBusy(false) }
  }

  return <section className="panel stack" id="hang-ve">
    <h2>Theo dõi hàng về</h2>
    {subscribed.length ? <ul className={styles.addressResults}>{subscribed.map(product =>
      <li key={product.id} className="split"><Link className="text-link" href={`/san-pham/${product.id}`}>{product.name}</Link>
        <span>{product.stock ? 'Đã có hàng' : 'Đang chờ'}</span>
        <Button size="small" variant="ghost" disabled={busy} onClick={() => void update(product.id, false)}>Bỏ theo dõi</Button>
      </li>)}</ul> : <p>Bạn chưa theo dõi sản phẩm nào.</p>}
    {!!available.length && <form className={styles.addressSearch} onSubmit={event => {
      event.preventDefault()
      if (selected) void update(selected, true)
    }}>
      <label>Sản phẩm hết hàng<select value={selected} onChange={event => setSelected(event.target.value)} required>
        <option value="">Chọn sản phẩm</option>
        {available.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select></label>
      <Button type="submit" variant="outline" disabled={!selected || busy}>Theo dõi</Button>
    </form>}
  </section>
}

export function Account() {
  const { snapshot, refresh, notify } = useForge()
  const router = useRouter()
  const [registering, setRegistering] = useState(false)
  const [editing, setEditing] = useState<Address | 'new' | null>(null)
  const [loading, setLoading] = useState('')
  const [error, setError] = useState<{ target: string; message: string } | null>(null)
  const user = snapshot.user

  async function run(target: string, action: () => Promise<void>) {
    setError(null)
    setLoading(target)
    try { await action() }
    catch (error) { setError({ target, message: (error as Error).message }) }
    finally { setLoading('') }
  }

  function onAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = fields(event.currentTarget)
    void run('auth', async () => {
      if (registering) await mutate('register', data)
      const result = await signIn('credentials', { email: data.email, password: data.password, redirect: false })
      if (!result?.ok || result.error) throw new Error('Không đăng nhập được. Kiểm tra email và mật khẩu.')
      await refresh()
      router.refresh()
    })
  }

  function onSave(event: FormEvent<HTMLFormElement>, action: string, message: string) {
    event.preventDefault()
    const form = event.currentTarget
    const data = fields(form)
    void run(action, async () => {
      await mutate(action, data)
      if (action === 'password') form.reset()
      await refresh()
      notify(message)
    })
  }

  const showError = (target: string) => error?.target === target && <p className="form-error" role="alert">{error.message}</p>

  if (!user) return <div className="page-shell"><section className="panel stack auth-panel"><h1>{registering ? 'Tạo tài khoản' : 'Đăng nhập'}</h1><p>Lưu địa chỉ, theo dõi đơn hàng và quản lý hangar.</p><form className="stack" onSubmit={onAuth} key={String(registering)}>{registering && <label>Họ và tên<input name="name" autoComplete="name" required /></label>}<label>Email<input name="email" type="email" autoComplete="email" required /></label><label>Mật khẩu<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined} required /></label>{showError('auth')}<Button type="submit" disabled={!!loading}>{loading ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}</Button></form><Button variant="outline" disabled={!!loading} onClick={() => { setRegistering(!registering); setError(null) }}>{registering ? 'Quay lại đăng nhập' : 'Tạo tài khoản mới'}</Button></section></div>

  return <div className="page-shell stack"><div className="page-heading"><h1>Tài khoản</h1><div className="button-row"><Link href="/yeu-thich" className="text-link">Sản phẩm yêu thích</Link><Link href="/hangar" className="text-link">Hangar</Link>{user.role === 'ADMIN' && <Link href="/admin" className="text-link">Quản trị</Link>}<Button variant="outline" disabled={!!loading} onClick={() => void run('signOut', async () => { await signOut({ redirect: false }); await refresh(); router.refresh() })}>Đăng xuất</Button></div>{showError('signOut')}</div>
    <div className="columns account-columns">
      <section className="panel stack"><h2>Thông tin cá nhân</h2><p>Điểm thành viên <strong>{snapshot.loyaltyPoints ?? 0}</strong></p><form className="stack" onSubmit={event => onSave(event, 'profile', 'Đã cập nhật hồ sơ.')}><label>Email<input value={user.email} readOnly /></label><label>Họ và tên<input name="name" defaultValue={user.name} autoComplete="name" required /></label><label>Số điện thoại<input name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" /></label>{showError('profile')}<Button type="submit" disabled={!!loading}>Lưu hồ sơ</Button></form></section>
      <section className="panel stack"><h2>Đổi mật khẩu</h2><form className="stack" onSubmit={event => onSave(event, 'password', 'Đã đổi mật khẩu.')}><label>Mật khẩu hiện tại<input name="currentPassword" type="password" autoComplete="current-password" required /></label><label>Mật khẩu mới<input name="password" type="password" minLength={8} autoComplete="new-password" required /></label>{showError('password')}<Button type="submit" disabled={!!loading}>Đổi mật khẩu</Button></form></section>
    </div>
    <section className="panel stack" id="dia-chi"><div className="split"><h2>Sổ địa chỉ</h2><Button variant="outline" onClick={() => setEditing('new')}>Thêm địa chỉ</Button></div>
      {snapshot.addresses.length === 0 && <p>Bạn chưa lưu địa chỉ nào.</p>}
      {snapshot.addresses.map(address => <article className="address-row" key={address.id}><div><strong>{address.name}</strong><p>{address.phone} · {[address.address, address.ward, address.city].filter(Boolean).join(', ')}</p></div><div className="button-row"><Button size="small" variant="outline" disabled={!!loading} onClick={() => setEditing(address)}>Sửa</Button><Button size="small" variant="ghost" disabled={!!loading} onClick={() => void run(address.id, async () => { await mutate('deleteAddress', { id: address.id }); await refresh(); if (editing && editing !== 'new' && editing.id === address.id) setEditing(null); notify('Đã xóa địa chỉ.') })}>Xóa</Button></div>{showError(address.id)}</article>)}
      {editing && <AddressEditor key={editing === 'new' ? 'new' : editing.id}
        address={editing === 'new' ? undefined : editing} geocoding={!!snapshot.geocodingEnabled}
        saving={!!loading} error={error?.target === 'address' ? error.message : undefined}
        onClose={() => { setEditing(null); setError(null) }} onSubmit={data => void run('address', async () => {
          await mutate('address', { data: { ...data, id: editing === 'new' ? undefined : editing.id } })
          setEditing(null)
          await refresh()
          notify('Đã lưu địa chỉ.')
        })} />}
    </section>
    <section id="don-hang" className="panel stack"><h2>Đơn hàng</h2><Orders orders={snapshot.accountOrders ?? snapshot.orders} /></section>
    <RestockPreferences />
  </div>
}

export function Wishlist() {
  const { snapshot, ready, wishlist, toggleWish } = useForge()
  const products = snapshot.products.filter(product => product.active && wishlist.includes(product.id))
  return <div className="page-shell stack"><div className="page-heading"><h1>Sản phẩm yêu thích</h1></div>{!ready ? <p role="status">Đang tải danh sách…</p> : products.length > 0 ? <div className="product-grid">{products.map(product => <div className="stack" key={product.id}><ProductCard product={product} /><Button variant="outline" onClick={() => void toggleWish(product.id)}>Bỏ yêu thích</Button></div>)}</div> : <div className="empty-state"><h2>Chưa có sản phẩm yêu thích</h2><p>Chạm biểu tượng trái tim khi xem một sản phẩm để lưu vào đây.</p><Button asChild><Link href="/san-pham">Xem danh mục</Link></Button></div>}</div>
}
