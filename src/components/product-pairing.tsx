'use client'

import { Button } from './ui/button'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { useForge } from '@/features/forge-provider'
import { money } from '@/lib/utils'
import type { Product } from '@/types/forge'
import { AddProduct, Price, ProductImage } from './product-card'
import { findAssemblyTool } from './kit-accessory'

export function ProductPairing({ product }: { product: Product }) {
  const { snapshot, items, addPair, busy, notify } = useForge()
  if (!product.stock) return null
  const cart = new Set(items.map(item => item.productId))
  const model = product.category === 'Mô hình'
  const ordered = new Map<string, number>()
  const orders = snapshot.user?.role === 'CUSTOMER' ? snapshot.orders : []
  for (const order of orders) {
    if (order.status !== 'Hoàn thành' || !order.items.some(item => item.productId === product.id)) continue
    for (const item of order.items) ordered.set(item.productId, (ordered.get(item.productId) ?? 0) + 1)
  }
  const candidates = snapshot.products.filter(other => other.id !== product.id && other.active && other.stock > 0 && !cart.has(other.id))
  const previous = candidates.filter(other => ordered.has(other.id)).sort((a, b) => (ordered.get(b.id) ?? 0) - (ordered.get(a.id) ?? 0))[0]
  const pair = previous ?? (model ? findAssemblyTool(candidates) : candidates.find(other => other.category === 'Mô hình'))
  if (!pair) return null
  return <section className="product-pairing details-section">
    <div className="stack">
      <h2>{previous ? 'Bạn đã mua cùng' : 'Gợi ý kết hợp'}</h2>
      <p>{previous ? 'Gợi ý từ những đơn bạn đã nhận.' : 'Kết hợp mô hình với dụng cụ có sẵn trong danh mục.'}</p>
    </div>
    <div className="pairing-items">
      <div className="pairing-item">
        <div className="product-image"><ProductImage src={product.images[0]} alt="" sizes="100px" /></div>
        <div><strong>{product.name}</strong><Price product={product} /></div>
      </div>
      <Plus aria-hidden="true" size={20} />
      <div className="pairing-item">
        <Link className="product-image" href={`/san-pham/${pair.id}`} aria-label={pair.name}><ProductImage src={pair.images[0]} alt="" sizes="100px" /></Link>
        <div><Link href={`/san-pham/${pair.id}`}>{pair.name}</Link><Price product={pair} /></div>
      </div>
    </div>
    <div className="pairing-total">
      <p>Giá hai sản phẩm <strong>{money(product.price + pair.price)}</strong></p>
      <Button disabled={busy} onClick={async () => {
        try { await addPair(product,pair); notify('Đã thêm cả hai sản phẩm vào giỏ') }
        catch (error) { notify((error as Error).message) }
      }}>Thêm combo vào giỏ</Button>
      <AddProduct product={pair} />
    </div>
  </section>
}
