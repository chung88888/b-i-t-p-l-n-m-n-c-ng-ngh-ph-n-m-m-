'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { Box, Eye, GitCompareArrows, Heart, Plus } from 'lucide-react'
import type { Product } from '@/types/forge'
import { useForge } from '@/features/forge-provider'
import { money } from '@/lib/utils'
import { useGuest } from '@/store/guest'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

export function ProductImage({ src, alt, sizes = '(max-width: 600px) 50vw, (max-width: 1050px) 32vw, 25vw', priority = false }: { src?: string; alt: string; sizes?: string; priority?: boolean }) {
  const [failed, setFailed] = useState<string>()
  if (!src || src === failed) return <div className="image-empty"><Box size={34} aria-hidden="true" /><span>Chưa có ảnh</span></div>
  return <Image fill sizes={sizes} src={src} alt={alt} preload={priority} onError={() => setFailed(src)} unoptimized={src.startsWith('http')} />
}

export function Price({ product }: { product: Product }) {
  return <div className="price"><strong>{money(product.price)}</strong>{product.oldPrice && product.oldPrice > product.price && <del>{money(product.oldPrice)}</del>}</div>
}

export function ProductActions({ product }: { product: Product }) {
  const { wishlist, toggleWish, ready, notify } = useForge()
  const selections = useGuest(state => state.compare)
  const compare = useGuest(state => state.toggleCompare)
  const selected = selections.includes(product.id)
  return <div className="product-actions">
    <Button variant="outline" size="icon" aria-label="Yêu thích sản phẩm" aria-pressed={wishlist.includes(product.id)} disabled={!ready} onClick={() => void toggleWish(product.id)}><Heart size={18} fill={wishlist.includes(product.id) ? 'currentColor' : 'none'} /></Button>
    <Button variant="outline" size="icon" aria-label="Chọn để so sánh" aria-pressed={selected} disabled={!ready} onClick={() => { if (!selected && selections.length === 3) notify('Chỉ có thể so sánh tối đa 3 sản phẩm.'); else { compare(product.id); notify(selected ? 'Đã bỏ khỏi danh sách so sánh.' : 'Đã chọn để so sánh. Mở trang So sánh để xem.') } }}><GitCompareArrows size={18} /></Button>
  </div>
}

export function AddProduct({ product, quantity = 1, onAdded, compact = false, buyNow = false }: { product: Product; quantity?: number; onAdded?: () => void; compact?: boolean; buyNow?: boolean }) {
  const { busy, ready, changeQuantity, notify } = useForge()
  return <Button size={compact ? 'icon' : 'default'} aria-label={buyNow ? `Mua ngay ${product.name}` : `Thêm ${product.name} vào giỏ`} disabled={!ready || busy || !product.stock || !product.active} onClick={async () => {
    try {
      await changeQuantity(product, quantity, true)
      notify('Đã thêm vào giỏ hàng.')
      onAdded?.()
    } catch (error) { notify(error instanceof Error ? error.message : 'Không thêm được sản phẩm.') }
  }}><Plus size={18} />{!compact && (product.stock ? (buyNow ? 'Mua ngay' : 'Thêm vào giỏ') : 'Hết hàng')}</Button>
}

export function ProductCard({ product }: { product: Product }) {
  const [open, setOpen] = useState(false)
  const href = `/san-pham/${product.id}`
  const discount = product.oldPrice && product.oldPrice > product.price ? Math.round(100 * (1 - product.price / product.oldPrice)) : 0
  return <article className="product-card">
    <div className="product-visual">
      <Link href={href} className="product-image" aria-label={product.name}><ProductImage src={product.images[0]} alt={`Ảnh minh họa ${product.name}`} /></Link>
      <div className="product-badges">{product.preorder && <span className="badge">Đặt trước</span>}{discount > 0 && <span className="badge sale">−{discount}%</span>}</div>
      <Button className="quick-button" variant="outline" size="icon" aria-label={`Xem nhanh ${product.name}`} onClick={() => setOpen(true)}><Eye size={18} /></Button>
    </div>
    <div className="product-copy">
      <small>{[product.grade, product.scale].filter(Boolean).join(' / ') || product.category}</small>
      <h3><Link href={href}>{product.name}</Link></h3>
      <div className="split"><Price product={product} /><AddProduct product={product} compact /></div>
    </div>
    {open && <Dialog title={product.name} onClose={() => setOpen(false)}>
      <div className="quick-view"><div className="product-image"><ProductImage src={product.images[0]} alt={`Ảnh minh họa ${product.name}`} sizes="400px" /></div>
        <p>{product.description}</p><Price product={product} /><ProductActions product={product} />
        <div className="button-row"><AddProduct product={product} /><Button asChild variant="outline"><Link href={href}>Xem chi tiết</Link></Button></div>
      </div>
    </Dialog>}
  </article>
}
