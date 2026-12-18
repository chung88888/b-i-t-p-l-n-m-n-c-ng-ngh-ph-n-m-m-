'use client'

import Link from 'next/link'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useForge } from '@/features/forge-provider'
import { money } from '@/lib/utils'
import type { Product } from '@/types/forge'
import { ProductImage } from './product-card'
import { findAssemblyTool } from './kit-accessory'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

export function CartDrawer({ onClose }: { onClose: () => void }) {
  const { snapshot, items, ready, busy, changeQuantity } = useForge()
  const [notice, setNotice] = useState('')
  const lines = items.map(item => ({ ...item, product: snapshot.products.find(product => product.id === item.productId) }))
  const total = lines.reduce((sum, { product, quantity }) => sum + (product?.active ? product.price * quantity : 0), 0)
  const unavailable = lines.some(({ product, quantity }) => !product?.active || product.stock < quantity)
  const accessory = lines.some(({ product }) => product?.category === 'Mô hình')
    ? findAssemblyTool(snapshot.products.filter(product => product.active && product.stock > 0 && !items.some(item => item.productId === product.id)))
    : undefined
  const disabled = !ready || busy

  async function update(product: Product, quantity: number, increment = false) {
    setNotice('')
    try {
      await changeQuantity(product, quantity, increment)
      setNotice(quantity === 0 ? 'Đã bỏ sản phẩm khỏi giỏ.' : increment ? 'Đã thêm sản phẩm vào giỏ.' : 'Đã cập nhật số lượng.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không cập nhật được giỏ hàng.')
    }
  }

  return <Dialog title="Giỏ hàng" onClose={onClose} variant="drawer">
    <div className="drawer-body">
      {!ready ? <p role="status">Đang tải giỏ hàng…</p> : lines.length ? <ul className="drawer-lines">
        {lines.map(({ product, productId, quantity }) => <li key={productId}>
          {product ? <>
            <Link href={`/san-pham/${product.id}`} className="product-image" onClick={onClose} aria-label={product.name}><ProductImage src={product.images[0]} alt="" sizes="76px" /></Link>
            <div className="drawer-line-copy">
              <Link href={`/san-pham/${product.id}`} onClick={onClose}>{product.name}</Link>
              <strong>{money(product.price * quantity)}</strong>
              {(!product.active || product.stock < quantity) && <small className="form-error">{product.active && product.stock ? `Chỉ còn ${product.stock} sản phẩm` : 'Sản phẩm hiện không có sẵn'}</small>}
              <div className="quantity-control">
                <Button size="icon" variant="outline" aria-label={`Giảm số lượng ${product.name}`} disabled={disabled || quantity <= 1 || !product.active || !product.stock} onClick={() => void update(product, quantity - 1)}><Minus size={15} /></Button>
                <span aria-label={`Số lượng ${quantity}`}>{quantity}</span>
                <Button size="icon" variant="outline" aria-label={`Tăng số lượng ${product.name}`} disabled={disabled || !product.active || quantity >= product.stock} onClick={() => void update(product, quantity + 1)}><Plus size={15} /></Button>
                <Button size="icon" variant="ghost" aria-label={`Bỏ ${product.name} khỏi giỏ`} disabled={disabled} onClick={() => void update(product, 0)}><Trash2 size={17} /></Button>
              </div>
            </div>
          </> : <p>Sản phẩm đã ngừng bán. <Link className="text-link" href="/gio-hang" onClick={onClose}>Mở giỏ hàng</Link> để kiểm tra.</p>}
        </li>)}
      </ul> : <div className="empty-state"><ShoppingBag size={26} /><h3>Giỏ hàng đang trống</h3><Button asChild variant="outline"><Link href="/san-pham" onClick={onClose}>Khám phá danh mục <ArrowRight size={16} /></Link></Button></div>}
      {accessory && <section className="drawer-combo"><h3>Dụng cụ cho kit trong giỏ</h3><div>
        <Link href={`/san-pham/${accessory.id}`} className="product-image" aria-label={accessory.name} onClick={onClose}><ProductImage src={accessory.images[0]} alt="" sizes="56px" /></Link>
        <p><Link href={`/san-pham/${accessory.id}`} onClick={onClose}>{accessory.name}</Link><strong>{money(accessory.price)}</strong></p>
        <Button size="icon" variant="outline" disabled={disabled} aria-label={`Thêm ${accessory.name} vào giỏ`} onClick={() => void update(accessory, 1, true)}><Plus size={19} /></Button>
      </div></section>}
      <p className="drawer-notice" role="status">{notice}</p>
    </div>
    {lines.length > 0 && <div className="drawer-summary">
      <div className="split"><span>Tạm tính</span><strong>{money(total)}</strong></div>
      <p>Phí giao hàng và ưu đãi được tính khi đặt hàng.</p>
      {busy ? <Button disabled>Đang cập nhật giỏ hàng…</Button> : unavailable ? <Button asChild><Link href="/gio-hang" onClick={onClose}>Kiểm tra giỏ hàng</Link></Button> : <>
        <Button asChild><Link href="/thanh-toan" onClick={onClose}>Thanh toán <ArrowRight size={18} /></Link></Button>
        <Button asChild variant="outline"><Link href="/gio-hang" onClick={onClose}>Xem giỏ hàng</Link></Button>
      </>}
    </div>}
  </Dialog>
}
