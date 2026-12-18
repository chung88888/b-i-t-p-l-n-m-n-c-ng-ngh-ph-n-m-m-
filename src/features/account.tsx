'use client'

import Link from 'next/link'
import { signIn, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { Address, Order } from '@/types/forge'
import { localDate, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ProductCard } from '@/components/product-card'
import { useForge } from './forge-provider'
import { mutate } from './api'

const addressFields = [['name', 'Người nhận', 'name'], ['phone', 'Số điện thoại', 'tel'], ['city', 'Tỉnh / thành phố', 'address-level1'], ['address', 'Địa chỉ', 'street-address']] as const

function fields(form: HTMLFormElement) {
  return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)]))
}

export function Orders({ orders }: { orders: Order[] }) {
  return orders.length ? <div className="order-history">{[...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(order => <details key={order.id}>
    <summary><span>{localDate(new Date(order.createdAt))}</span><span className="badge">{order.status}</span><strong>{money(order.total)}</strong></summary>
    <div className="stack order-details"><p>Mã đơn <strong>{order.id}</strong></p><p>{order.name} · {order.phone}</p><p>{order.address}, {order.city}</p><p>{order.method === 'BANK' ? 'Chuyển khoản (thử nghiệm)' : 'Thanh toán khi nhận hàng'}</p>{order.note && <p>Ghi chú {order.note}</p>}<ul className="summary-lines">{order.items.map(item => <li key={item.productId}><span>{item.quantity} × {item.name}</span><strong>{money(item.price * item.quantity)}</strong></li>)}</ul><p>Phí giao hàng {money(order.shipping)} · Giảm giá {money(order.discount)}</p></div>
  </details>)}</div> : <p>Bạn chưa đặt đơn hàng nào.</p>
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
      if (action === 'address') {
        const id = editing && editing !== 'new' ? editing.id : undefined
        await mutate(action, { data: { ...data, ...(id && { id }) } })
        setEditing(null)
      } else await mutate(action, data)
      if (action === 'password') form.reset()
      await refresh()
      notify(message)
    })
  }

  const showError = (target: string) => error?.target === target && <p className="form-error" role="alert">{error.message}</p>

  if (!user) return <div className="page-shell"><section className="panel stack auth-panel"><h1>{registering ? 'Tạo tài khoản' : 'Đăng nhập'}</h1><p>Lưu địa chỉ, theo dõi đơn hàng và quản lý hangar.</p><form className="stack" onSubmit={onAuth} key={String(registering)}>{registering && <label>Họ và tên<input name="name" autoComplete="name" required /></label>}<label>Email<input name="email" type="email" autoComplete="email" required /></label><label>Mật khẩu<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined} required /></label>{showError('auth')}<Button type="submit" disabled={!!loading}>{loading ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}</Button></form><Button variant="outline" disabled={!!loading} onClick={() => { setRegistering(!registering); setError(null) }}>{registering ? 'Quay lại đăng nhập' : 'Tạo tài khoản mới'}</Button></section></div>

  return <div className="page-shell stack"><div className="page-heading"><h1>Tài khoản</h1><div className="button-row"><Link href="/yeu-thich" className="text-link">Sản phẩm yêu thích</Link><Link href="/hangar" className="text-link">Hangar</Link>{user.role === 'ADMIN' && <Link href="/admin" className="text-link">Quản trị</Link>}<Button variant="outline" disabled={!!loading} onClick={() => void run('signOut', async () => { await signOut({ redirect: false }); await refresh(); router.refresh() })}>Đăng xuất</Button></div>{showError('signOut')}</div>
    <div className="columns account-columns">
      <section className="panel stack"><h2>Thông tin cá nhân</h2><form className="stack" onSubmit={event => onSave(event, 'profile', 'Đã cập nhật hồ sơ.')}><label>Email<input value={user.email} readOnly /></label><label>Họ và tên<input name="name" defaultValue={user.name} autoComplete="name" required /></label><label>Số điện thoại<input name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" /></label>{showError('profile')}<Button type="submit" disabled={!!loading}>Lưu hồ sơ</Button></form></section>
      <section className="panel stack"><h2>Đổi mật khẩu</h2><form className="stack" onSubmit={event => onSave(event, 'password', 'Đã đổi mật khẩu.')}><label>Mật khẩu hiện tại<input name="currentPassword" type="password" autoComplete="current-password" required /></label><label>Mật khẩu mới<input name="password" type="password" minLength={8} autoComplete="new-password" required /></label>{showError('password')}<Button type="submit" disabled={!!loading}>Đổi mật khẩu</Button></form></section>
    </div>
    <section className="panel stack" id="dia-chi"><div className="split"><h2>Sổ địa chỉ</h2><Button variant="outline" onClick={() => setEditing('new')}>Thêm địa chỉ</Button></div>
      {snapshot.addresses.length === 0 && <p>Bạn chưa lưu địa chỉ nào.</p>}
      {snapshot.addresses.map(address => <article className="address-row" key={address.id}><div><strong>{address.name}</strong><p>{address.phone} · {address.address}, {address.city}</p></div><div className="button-row"><Button size="small" variant="outline" disabled={!!loading} onClick={() => setEditing(address)}>Sửa</Button><Button size="small" variant="ghost" disabled={!!loading} onClick={() => void run(address.id, async () => { await mutate('deleteAddress', { id: address.id }); await refresh(); if (editing && editing !== 'new' && editing.id === address.id) setEditing(null); notify('Đã xóa địa chỉ.') })}>Xóa</Button></div>{showError(address.id)}</article>)}
      {editing && <form key={editing === 'new' ? 'new' : editing.id} className="stack" onSubmit={event => onSave(event, 'address', 'Đã lưu địa chỉ.')}><div className="form-grid">{addressFields.map(([key, label, autoComplete]) => <label key={key}>{label}<input name={key} required autoComplete={autoComplete} defaultValue={editing === 'new' ? '' : editing[key]} /></label>)}</div>{showError('address')}<div className="button-row"><Button type="submit" disabled={!!loading}>Lưu địa chỉ</Button><Button variant="ghost" disabled={!!loading} onClick={() => setEditing(null)}>Hủy</Button></div></form>}
    </section>
    <section id="don-hang" className="panel stack"><h2>Đơn hàng</h2><Orders orders={(user.role === 'ADMIN' ? snapshot.orders.filter(order => order.email.toLowerCase() === user.email.toLowerCase()) : snapshot.orders)} /></section>
  </div>
}

export function Wishlist() {
  const { snapshot, ready, wishlist, toggleWish } = useForge()
  const products = snapshot.products.filter(product => product.active && wishlist.includes(product.id))
  return <div className="page-shell stack"><div className="page-heading"><h1>Sản phẩm yêu thích</h1></div>{!ready ? <p role="status">Đang tải danh sách…</p> : products.length > 0 ? <div className="product-grid">{products.map(product => <div className="stack" key={product.id}><ProductCard product={product} /><Button variant="outline" onClick={() => void toggleWish(product.id)}>Bỏ yêu thích</Button></div>)}</div> : <div className="empty-state"><h2>Chưa có sản phẩm yêu thích</h2><p>Chạm biểu tượng trái tim khi xem một sản phẩm để lưu vào đây.</p><Button asChild><Link href="/san-pham">Xem danh mục</Link></Button></div>}</div>
}
