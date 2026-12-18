'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Banknote, Check, CreditCard, Trash2 } from 'lucide-react'
import type { Line, Order, Product, Shipping } from '@/types/forge'
import { shippingFee } from '@/types/forge'
import { localDate, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ProductImage } from '@/components/product-card'
import { useForge } from './forge-provider'
import { mutate } from './api'

type Quote = { subtotal: number; shipping: number; discount: number; total: number }

function matches(items: Line[], products: Product[]) {
  return items.flatMap(line => {
    const product = products.find(item => item.id === line.productId && item.active)
    return product ? [{ line, product }] : []
  })
}

function EmptyCart() {
  return <div className="empty-state"><h2>Giỏ hàng đang trống</h2><p>Thêm mô hình hoặc phụ kiện từ danh mục.</p><Button asChild><Link href="/san-pham">Xem danh mục <ArrowRight size={17} /></Link></Button></div>
}

function Totals({ quote }: { quote: Quote }) {
  return <dl className="totals">
    <div><dt>Tạm tính</dt><dd>{money(quote.subtotal)}</dd></div>
    <div><dt>Giao hàng</dt><dd>{quote.shipping > 0 ? money(quote.shipping) : 'Miễn phí'}</dd></div>
    {quote.discount > 0 && <div><dt>Giảm giá</dt><dd>−{money(quote.discount)}</dd></div>}
    <div className="total"><dt>Tổng cộng</dt><dd>{money(quote.total)}</dd></div>
  </dl>
}

export function Cart() {
  const { snapshot, ready, busy, items, changeQuantity, notify } = useForge()
  const products = matches(items, snapshot.products)
  const subtotal = products.reduce((sum, { line, product }) => sum + line.quantity * product.price, 0)
  const shipping = shippingFee(subtotal)
  const problems = products.some(({ line, product }) => line.quantity > product.stock)
  const unavailable = items.filter(item => !products.some(({ line }) => line.productId === item.productId))

  function update(product: Product, quantity: number) {
    void changeQuantity(product, quantity).catch(error => notify(error.message))
  }

  return <div className="page-shell stack"><div className="page-heading"><h1>Giỏ hàng</h1></div>
    {!ready ? <p role="status">Đang tải giỏ hàng…</p> : !items.length ? <EmptyCart /> : <div className="purchase-layout">
      <section className="panel order-lines" aria-label="Sản phẩm trong giỏ">
        {products.map(({ line, product }) => <article key={product.id} className="cart-line">
          <Link className="product-image" href={`/san-pham/${product.id}`}><ProductImage src={product.images[0]} alt={`Ảnh minh họa ${product.name}`} sizes="110px" /></Link>
          <div className="cart-item-copy"><h2><Link href={`/san-pham/${product.id}`}>{product.name}</Link></h2><p>{money(product.price)}</p>{line.quantity > product.stock && <p className="form-error">{product.stock ? `Chỉ còn ${product.stock} sản phẩm` : 'Sản phẩm đã hết hàng'}</p>}</div>
          <div className="quantity-control"><Button variant="outline" size="icon" disabled={busy || line.quantity <= 1 || !product.stock} aria-label={`Giảm số lượng ${product.name}`} onClick={() => update(product, line.quantity - 1)}>−</Button><output aria-label="Số lượng">{line.quantity}</output><Button variant="outline" size="icon" disabled={busy || line.quantity >= product.stock} aria-label={`Tăng số lượng ${product.name}`} onClick={() => update(product, line.quantity + 1)}>+</Button></div>
          <strong>{money(line.quantity * product.price)}</strong><Button variant="ghost" size="icon" disabled={busy} aria-label={`Xóa ${product.name}`} onClick={() => update(product, 0)}><Trash2 size={18} /></Button>
        </article>)}
        {unavailable.map(item => <div key={item.productId} className="split unavailable"><p>Sản phẩm này đã ngừng bán.</p><Button variant="outline" disabled={busy} onClick={() => update({ id: item.productId, stock: 0 } as Product, 0)}>Xóa khỏi giỏ</Button></div>)}
      </section>
      <aside className="panel stack order-summary"><h2>Tóm tắt đơn hàng</h2><Totals quote={{ subtotal, shipping, discount: 0, total: subtotal + shipping }} /><p>Phí giao hàng và mã giảm giá sẽ được xác nhận khi thanh toán.</p>{problems || unavailable.length ? <p className="form-error">Cập nhật sản phẩm trong giỏ để tiếp tục.</p> : <Button asChild><Link href="/thanh-toan">Tiến hành thanh toán <ArrowRight size={17} /></Link></Button>}<Link className="text-link" href="/san-pham">Tiếp tục mua sắm</Link></aside>
    </div>}
  </div>
}

const shippingFields = [['name', 'Người nhận', 'name'], ['phone', 'Số điện thoại', 'tel'], ['email', 'Email', 'email'], ['city', 'Tỉnh / thành phố', 'address-level1'], ['address', 'Địa chỉ giao hàng', 'street-address']] as const

export function Checkout() {
  const { snapshot, ready, items, busy, clearCart, refresh } = useForge()
  const [addressId, setAddressId] = useState('')
  const [code, setCode] = useState('')
  const [applied, setApplied] = useState('')
  const [method, setMethod] = useState<'COD' | 'BANK'>('COD')
  const [result, setResult] = useState<{ key: string; quote: Quote } | null>(null)
  const [quotedError, setQuotedError] = useState<{ key: string; text: string } | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [order, setOrder] = useState<Order>()
  const request = useRef<{ signature: string; id: string } | null>(null)
  const itemsKey = JSON.stringify(items)
  const quoteKey = JSON.stringify([itemsKey, applied])
  const quote = result?.key === quoteKey ? result.quote : null
  const quoteError = quotedError?.key === quoteKey ? quotedError.text : ''
  const address = snapshot.addresses.find(item => item.id === addressId)
  const products = matches(items, snapshot.products)
  const email = snapshot.user?.email ?? ''

  useEffect(() => {
    if (!ready || busy || itemsKey === '[]' || order) return
    let current = true
    void mutate<Quote>('quote', { items: JSON.parse(itemsKey) as Line[], code: applied }).then(value => {
      if (current) { setResult({ key: quoteKey, quote: value }); setQuotedError(null) }
    }).catch(error => {
      if (current) { setQuotedError({ key: quoteKey, text: (error as Error).message }); setResult(null) }
    })
    return () => { current = false }
  }, [ready, busy, itemsKey, applied, quoteKey, order])

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!quote || !items.length || sending) return
    const form = new FormData(event.currentTarget)
    const shipping = Object.fromEntries([...shippingFields.map(([key]) => key), 'note'].map(key => [key, String(form.get(key) ?? '').trim()])) as Shipping
    const signature = JSON.stringify([items, applied, method, shipping])
    request.current = request.current?.signature === signature ? request.current : { signature, id: crypto.randomUUID() }
    setSending(true)
    setError('')
    try {
      const result = await mutate<{ order: Order }>('checkout', { items, code: applied, method, shipping, requestId: request.current.id })
      setOrder(result.order)
      clearCart()
      void refresh().catch(() => undefined)
    } catch (error) { setError((error as Error).message) }
    finally { setSending(false) }
  }

  if (order) return <div className="page-shell stack"><div className="empty-state success"><Check size={38} /><h1>Đã đặt hàng</h1><p>Mã đơn <strong>{order.id}</strong> · {money(order.total)}</p><p>{order.method === 'BANK' ? 'Đơn đang chờ thanh toán chuyển khoản ở chế độ thử nghiệm.' : 'Bạn sẽ thanh toán khi nhận hàng.'}</p><p>{localDate(new Date(order.createdAt))}</p><div className="button-row">{snapshot.user && <Button asChild variant="outline"><Link href="/tai-khoan#don-hang">Xem đơn hàng</Link></Button>}<Button asChild><Link href="/san-pham">Tiếp tục mua sắm</Link></Button></div></div></div>
  return <div className="page-shell stack"><div className="page-heading"><h1>Thanh toán</h1><Link className="text-link" href="/gio-hang">Quay lại giỏ hàng</Link></div>
    {!ready ? <p role="status">Đang tải đơn hàng…</p> : !items.length ? <EmptyCart /> : <div className="purchase-layout">
      <form id="checkout-form" className="panel stack" onSubmit={checkout}>
        <h2>Địa chỉ nhận hàng</h2>
        {snapshot.addresses.length > 0 && <label>Địa chỉ đã lưu<select aria-label="Địa chỉ đã lưu" value={addressId} onChange={event => setAddressId(event.target.value)}><option value="">Nhập địa chỉ mới</option>{snapshot.addresses.map(item => <option key={item.id} value={item.id}>{item.name}, {item.address}</option>)}</select></label>}
        <div className="form-grid" key={addressId}>{shippingFields.map(([key, label, autoComplete]) => <label key={key}>{label}<input name={key} autoComplete={autoComplete} required defaultValue={key === 'email' ? email : address?.[key] ?? (key === 'name' ? snapshot.user?.name : key === 'phone' ? snapshot.user?.phone : '')} type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'} /></label>)}</div>
        <label>Ghi chú (không bắt buộc)<textarea name="note" rows={3} /></label>
        <fieldset className="payment-methods"><legend>Phương thức thanh toán</legend><label className="payment-option"><input type="radio" name="method" checked={method === 'COD'} onChange={() => setMethod('COD')} /><Banknote size={22} /> Thanh toán khi nhận hàng (COD)</label><label className="payment-option"><input type="radio" name="method" checked={method === 'BANK'} onChange={() => setMethod('BANK')} /><CreditCard size={22} /> Chuyển khoản ngân hàng (thử nghiệm)</label></fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
      <aside className="panel stack order-summary"><h2>Đơn hàng của bạn</h2><ul className="summary-lines">{products.map(({ product, line }) => <li key={product.id}><span>{line.quantity} × {product.name}</span><strong>{money(product.price * line.quantity)}</strong></li>)}</ul>
        <form className="coupon-form" onSubmit={event => { event.preventDefault(); setApplied(code.trim()) }}><label>Mã giảm giá<input value={code} onChange={event => setCode(event.target.value)} placeholder="Nhập mã" /></label><Button type="submit" variant="outline">Áp dụng</Button></form>
        {applied && <Button variant="ghost" onClick={() => { setCode(''); setApplied('') }}>Gỡ mã {applied}</Button>}
        {quote ? <Totals quote={quote} /> : quoteError ? <p className="form-error" role="alert">{quoteError}</p> : <p role="status">Đang tính tổng tiền…</p>}
        <Button type="submit" form="checkout-form" disabled={!quote || busy || sending} aria-busy={sending}>{sending ? 'Đang đặt hàng…' : 'Đặt hàng'} <ArrowRight size={17} /></Button>
      </aside>
    </div>}
  </div>
}
