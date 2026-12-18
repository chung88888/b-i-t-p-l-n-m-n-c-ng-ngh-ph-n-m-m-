'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Check, Trash2 } from 'lucide-react'
import type { DeliveryMethod, Line, Order, PaymentMethod, Product, Shipping } from '@/types/forge'
import { deliveryLabels, shippingFee } from '@/types/forge'
import { localDate, money } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ProductImage } from '@/components/product-card'
import { useForge } from './forge-provider'
import { mutate } from './api'
import { AddressLocation, addressLocation } from './commerce-address'
import styles from './commerce.module.css'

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

  function update(product: Pick<Product, 'id' | 'stock'>, quantity: number) {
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
        {unavailable.map(item => <div key={item.productId} className="split unavailable"><p>Sản phẩm này đã ngừng bán.</p><Button variant="outline" disabled={busy} onClick={() => update({ id: item.productId, stock: 0 }, 0)}>Xóa khỏi giỏ</Button></div>)}
      </section>
      <aside className="panel stack order-summary"><h2>Tóm tắt đơn hàng</h2><Totals quote={{ subtotal, shipping, discount: 0, total: subtotal + shipping }} /><p>Phí giao hàng và mã giảm giá sẽ được xác nhận khi thanh toán.</p>{problems || unavailable.length ? <p className="form-error">Cập nhật sản phẩm trong giỏ để tiếp tục.</p> : <Button asChild><Link href="/thanh-toan">Tiến hành thanh toán <ArrowRight size={17} /></Link></Button>}<Link className="text-link" href="/san-pham">Tiếp tục mua sắm</Link></aside>
    </div>}
  </div>
}

const recipientFields = [
  ['name', 'Người nhận', 'name', 'text', 120],
  ['phone', 'Số điện thoại', 'tel', 'tel', 24],
  ['email', 'Email', 'email', 'email', 254],
] as const
const steps = ['Người nhận', 'Địa chỉ', 'Giao hàng', 'Thanh toán', 'Xác nhận'] as const
const estimates: Record<DeliveryMethod, string> = {
  STANDARD: '2–5 ngày làm việc',
  EXPRESS: '1–2 ngày làm việc',
  PICKUP: 'Nhận sau khi cửa hàng xác nhận',
}
const paymentOptions: Record<PaymentMethod, string> = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  BANK: 'Chuyển khoản ngân hàng (thử nghiệm)',
}

function CheckoutSuccess({ order, signedIn }: { order: Order; signedIn: boolean }) {
  return <div className="page-shell stack"><div className={`empty-state success ${styles.success}`}>
    <Check size={38} aria-hidden /><h1>Đã đặt hàng</h1>
    <p>Mã đơn <strong>{order.id}</strong></p>
    <p>{localDate(new Date(order.createdAt))} · {order.status} · {money(order.total)}</p>
    <p>{order.name} · {order.phone} · {order.email}</p>
    <p>{deliveryLabels[order.deliveryMethod]} · {[order.address, order.ward, order.city].filter(Boolean).join(', ')}</p>
    <ul className="summary-lines">{order.items.map(item =>
      <li key={item.productId}><span>{item.quantity} × {item.name}</span><strong>{money(item.price * item.quantity)}</strong></li>
    )}</ul>
    <p>{order.method === 'BANK' ? 'Đơn đang chờ thanh toán chuyển khoản ở chế độ thử nghiệm.' : 'Bạn sẽ thanh toán khi nhận hàng.'}</p>
    <div className="button-row">
      {signedIn && <Button asChild variant="outline"><Link href="/tai-khoan#don-hang">Xem đơn hàng</Link></Button>}
      <Button asChild><Link href="/san-pham">Tiếp tục mua sắm</Link></Button>
    </div>
  </div></div>
}

export function Checkout() {
  const { snapshot, ready, items, busy, clearCart, refresh } = useForge()
  const user = snapshot.user
  const [step, setStep] = useState(0)
  const [recipient, setRecipient] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', email: user?.email ?? '', note: '' })
  const [location, setLocation] = useState(addressLocation)
  const [addressId, setAddressId] = useState('')
  const [code, setCode] = useState('')
  const [applied, setApplied] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('COD')
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('STANDARD')
  const [quoteVersion, setQuoteVersion] = useState(0)
  const [result, setResult] = useState<{ key: string; quote?: Quote; error?: string } | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [order, setOrder] = useState<Order>()
  const request = useRef<{ signature: string; id: string } | null>(null)
  const submitting = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const itemsKey = JSON.stringify(items)
  const quoteKey = JSON.stringify([itemsKey, applied, deliveryMethod, quoteVersion])
  const quote = result?.key === quoteKey ? result.quote : undefined
  const quoteError = result?.key === quoteKey ? result.error : undefined
  const products = matches(items, snapshot.products)
  const deliveryOptions: DeliveryMethod[] = snapshot.pickupAddress ? ['STANDARD', 'EXPRESS', 'PICKUP'] : ['STANDARD', 'EXPRESS']

  useEffect(() => {
    if (!ready || busy || itemsKey === '[]' || order) return
    let current = true
    void mutate<Quote>('quote', { items: JSON.parse(itemsKey) as Line[], code: applied, deliveryMethod })
      .then(quote => { if (current) setResult({ key: quoteKey, quote }) })
      .catch(error => { if (current) setResult({ key: quoteKey, error: (error as Error).message }) })
    return () => { current = false }
  }, [ready, busy, itemsKey, applied, deliveryMethod, quoteKey, order])

  function move(next: number) {
    setError('')
    setStep(next)
    heading.current?.focus()
  }

  function selectAddress(id: string) {
    setAddressId(id)
    setLocation(addressLocation(snapshot.addresses.find(address => address.id === id)))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step < steps.length - 1) {
      if (step === 2 && deliveryMethod !== 'PICKUP' && (!location.city.trim() || !location.address.trim())) {
        move(1)
        setError('Vui lòng nhập tỉnh / thành phố và địa chỉ giao hàng.')
        return
      }
      move(step + 1)
      return
    }
    if (!quote || !items.length || submitting.current || busy) return
    const address = deliveryMethod === 'PICKUP' ? {
      city: 'Nhận tại cửa hàng', address: snapshot.pickupAddress ?? '', ward: null, latitude: null, longitude: null,
    } : location
    const shipping: Shipping = {
      ...address, ...recipient, name: recipient.name.trim(), phone: recipient.phone.trim(),
      email: recipient.email.trim(), note: recipient.note.trim(),
    }
    const signature = JSON.stringify([items, applied, method, deliveryMethod, shipping])
    request.current = request.current?.signature === signature ? request.current : { signature, id: crypto.randomUUID() }
    submitting.current = true
    setSending(true)
    setError('')
    try {
      const { order } = await mutate<{ order: Order }>('checkout', {
        items, code: applied, method, deliveryMethod, shipping, requestId: request.current.id, expectedTotal: quote.total,
      })
      setOrder(order)
      clearCart()
      void refresh().catch(() => undefined)
    } catch (error) {
      setError((error as Error).message)
      setQuoteVersion(value => value + 1)
    } finally {
      submitting.current = false
      setSending(false)
    }
  }

  if (order) return <CheckoutSuccess order={order} signedIn={!!user} />
  return <div className="page-shell stack">
    <div className="page-heading"><h1>Thanh toán</h1><Link className="text-link" href="/gio-hang">Quay lại giỏ hàng</Link></div>
    {!ready ? <p role="status">Đang tải đơn hàng…</p> : !items.length ? <EmptyCart /> : <>
      <ol className={styles.steps} aria-label="Các bước thanh toán">{steps.map((label, index) =>
        <li key={label} aria-current={step === index ? 'step' : undefined}>
          {index < step ? <button type="button" disabled={sending} className="text-link" onClick={() => move(index)}>{label}</button> : label}
        </li>)}</ol>
      <div className="purchase-layout">
        <form className="panel stack" onSubmit={submit}>
          <h2 tabIndex={-1} ref={heading}>{steps[step]}</h2>
          {step === 0 && <>
            <div className="form-grid">{recipientFields.map(([key, label, autoComplete, type, maxLength]) =>
              <label key={key}>{label}<input name={key} autoComplete={autoComplete} type={type} maxLength={maxLength}
                value={recipient[key]} onChange={event => setRecipient({ ...recipient, [key]: event.target.value })} required /></label>)}</div>
            <label>Ghi chú (không bắt buộc)<textarea name="note" rows={3} maxLength={1000}
              value={recipient.note} onChange={event => setRecipient({ ...recipient, note: event.target.value })} /></label>
          </>}
          {step === 1 && <>
            {!!snapshot.addresses.length && <label>Địa chỉ đã lưu<select value={addressId} onChange={event => selectAddress(event.target.value)}>
              <option value="">Nhập địa chỉ mới</option>
              {snapshot.addresses.map(item => <option key={item.id} value={item.id}>{item.name}, {item.address}</option>)}
            </select></label>}
            <AddressLocation key={addressId} value={location} onChange={setLocation} geocoding={!!snapshot.geocodingEnabled} />
            {snapshot.pickupAddress && <Button type="button" variant="outline" onClick={() => { setDeliveryMethod('PICKUP'); move(2) }}>Dùng địa chỉ cửa hàng</Button>}
          </>}
          {step === 2 && <fieldset className={styles.options}>
            <legend>Phương thức giao hàng</legend>
            {deliveryOptions.map(value => <label className={styles.option} key={value}>
              <input type="radio" name="delivery" checked={value === deliveryMethod} onChange={() => setDeliveryMethod(value)} />
              <span><strong>{deliveryLabels[value]}</strong><small>{value === 'PICKUP' ? snapshot.pickupAddress
                : `${value === 'EXPRESS' ? money(60_000) : '30.000 ₫ · Miễn phí từ 1.500.000 ₫'} · Dự kiến ${estimates[value]}`}</small></span>
            </label>)}
          </fieldset>}
          {step === 3 && <fieldset className={styles.options}>
            <legend>Phương thức thanh toán</legend>
            {(Object.keys(paymentOptions) as PaymentMethod[]).map(value =>
              <label className={styles.option} key={value}>
                <input type="radio" name="method" checked={value === method} onChange={() => setMethod(value)} />
                <span>{paymentOptions[value]}{value === 'BANK' && <small>Đơn được ghi nhận với trạng thái chờ thanh toán.</small>}</span>
              </label>)}
          </fieldset>}
          {step === 4 && <div className="stack">
            <p><strong>{recipient.name}</strong> · {recipient.phone} · {recipient.email}</p>
            <p>{deliveryMethod === 'PICKUP' ? snapshot.pickupAddress : [location.address, location.ward, location.city].filter(Boolean).join(', ')}</p>
            <p>{deliveryLabels[deliveryMethod]} · {estimates[deliveryMethod]}</p>
            <p>{paymentOptions[method]}</p>
            {recipient.note && <p>{recipient.note}</p>}
          </div>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="button-row">
            {step > 0 && <Button type="button" variant="outline" disabled={sending} onClick={() => move(step - 1)}>Quay lại</Button>}
            <Button type="submit" disabled={sending || (step === 4 && (!quote || busy))} aria-busy={sending}>
              {sending ? 'Đang đặt hàng…' : step === 4 ? 'Đặt hàng' : 'Tiếp tục'} <ArrowRight size={17} aria-hidden />
            </Button>
          </div>
        </form>
        <aside className="panel stack order-summary">
          <h2>Đơn hàng của bạn</h2>
          <ul className="summary-lines">{products.map(({ product, line }) =>
            <li key={product.id}><span>{line.quantity} × {product.name}</span><strong>{money(product.price * line.quantity)}</strong></li>)}</ul>
          <form className="coupon-form" onSubmit={event => { event.preventDefault(); setApplied(code.trim().toUpperCase()) }}>
            <label>Mã giảm giá<input value={code} onChange={event => setCode(event.target.value)} maxLength={40} placeholder="Nhập mã" disabled={sending} /></label>
            <Button type="submit" variant="outline" disabled={sending}>Áp dụng</Button>
          </form>
          {applied && <Button variant="ghost" disabled={sending} onClick={() => { setCode(''); setApplied('') }}>Gỡ mã {applied}</Button>}
          {quote ? <Totals quote={quote} /> : quoteError ? <p className="form-error" role="alert">{quoteError}</p> : <p role="status">Đang tính tổng tiền…</p>}
        </aside>
      </div>
    </>}
  </div>
}
