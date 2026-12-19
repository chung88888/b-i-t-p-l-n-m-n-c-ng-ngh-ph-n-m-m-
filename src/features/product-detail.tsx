'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Maximize, Share2, Star } from 'lucide-react'
import type { Product } from '@/types/forge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { AddProduct, Price, ProductActions, ProductCard, ProductImage } from '@/components/product-card'
import { useForge } from './forge-provider'
import { RecentlyViewed } from '@/components/recently-viewed'
import { ProductPairing } from '@/components/product-pairing'
import Image from 'next/image'

const detailImages = new Map(['01', '02', '03', '08', '11', '20'].map(number => [
  `/images/${number}.webp`,
  `/images/${number}-detail.webp`,
]))

export const specs = [ ['grade', 'Grade'], ['series', 'Series'], ['brand', 'Thương hiệu'], ['category', 'Danh mục'], ['scale', 'Tỷ lệ'], ['height', 'Chiều cao'], ['difficulty', 'Độ khó'], ['detail', 'Độ chi tiết'], ['hours', 'Thời gian lắp'], ['accessories', 'Phụ kiện đi kèm'] ] as const

export function specValue(product: Product, key: (typeof specs)[number][0]) {
  const value = product[key]
  if (!value) return '—'
  if (key === 'height') return `${value} cm`
  if (key === 'detail' || key === 'difficulty') return `${value}/5`
  return value
}

export function ProductDetail({ product, related }: { product: Product; related: Product[] }) {
  const router = useRouter()
  const { snapshot, refresh, notify } = useForge()
  const detailImage = product.images.length === 1 ? detailImages.get(product.images[0]) : undefined
  const images = detailImage ? [...product.images, detailImage] : product.images
  const [image, setImage] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const imageAlt = `${images[image]?.endsWith('-detail.webp') ? 'Chi tiết ảnh minh họa' : 'Ảnh minh họa'} ${product.name}`
  const sku = 'sku' in product && typeof product.sku === 'string' ? product.sku : ''
  const reviews = snapshot.reviews.filter(review => review.productId === product.id && review.visible)
  const ownOrders = snapshot.user?.role === 'ADMIN' ? (snapshot.accountOrders ?? []) : snapshot.orders
  const canReview = Boolean(snapshot.user) && ownOrders.some(order =>
    order.status === 'Hoàn thành' && order.paymentStatus === 'PAID' && order.returnStatus !== 'APPROVED' &&
    order.items.some(item => item.productId === product.id),
  )

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url: location.href })
      else { await navigator.clipboard.writeText(location.href); notify('Đã sao chép liên kết sản phẩm.') }
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) notify('Không chia sẻ được liên kết.') }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setReviewError('')
    setReviewBusy(true)
    try {
      data.set('productId', product.id)
      const file = data.get('photo')
      if (!(file instanceof File) || !file.size) data.delete('photo')
      else if (file.size > 3*1024*1024 || data.has('removePhoto')) throw new Error('Chọn ảnh tối đa 3 MiB hoặc chọn xóa ảnh cũ.')
      const result = await fetch('/api/reviews', {method:'POST', body:data})
      if (!result.ok) throw new Error((await result.json()).error || 'Không lưu được đánh giá.')
      form.reset()
      await refresh()
      notify('Đã gửi đánh giá.')
    } catch (error) { setReviewError((error as Error).message) }
    finally { setReviewBusy(false) }
  }

  return <div className="page-shell stack pdp-page">
    <nav aria-label="Đường dẫn" className="breadcrumbs"><Link href="/">Trang chủ</Link><Link href="/san-pham">Danh mục</Link><span aria-current="page">{product.name}</span></nav>
    <div className="pdp-layout">
      <div className="stack">
        <div className="product-image pdp-image"><ProductImage src={images[image]} alt={imageAlt} sizes="(max-width: 760px) 100vw, 55vw" priority /><Button className="fullscreen-button" variant="outline" size="icon" aria-label="Xem ảnh toàn màn hình" onClick={() => setFullscreen(true)}><Maximize size={18} /></Button></div>
        {images.length > 1 && <div className="thumbs">{images.map((src, index) => <button key={`${src}-${index}`} aria-label={`Xem ảnh ${index + 1}`} aria-pressed={image === index} onClick={() => setImage(index)}><ProductImage src={src} alt="" sizes="90px" /></button>)}</div>}
        <small className="muted">{images[image]?.endsWith('-detail.webp') ? 'Chi tiết từ ảnh minh họa' : 'Ảnh minh họa'}</small>
      </div>
      <section className="stack pdp-copy">
        <div className="button-row"><span className="badge">{product.grade || product.category}</span>{product.preorder && <span className="badge">Đặt trước</span>}</div>
        <h1>{product.name}</h1>{sku && <small className="muted">Mã sản phẩm {sku}</small>}
        <div className="pdp-rating"><Star size={17} />{product.rating ? product.rating.toFixed(1) : 'Chưa có điểm'} <Link className="text-link" href="#danh-gia">{reviews.length} đánh giá</Link></div>
        <Price product={product} /><p>{product.description}</p>
        <p className="stock">{product.stock ? `Còn ${product.stock} sản phẩm` : 'Hết hàng'}</p>
        <div className="pdp-essentials"><dl>{[['grade', 'Grade'], ['series', 'Series'], ['scale', 'Tỷ lệ']].map(([key, label]) => {
          const value = product[key as 'grade' | 'series' | 'scale']
          return value && <div key={key}><dt>{label}</dt><dd>{value}</dd></div>
        })}</dl></div>
        <label className="quantity">Số lượng<input type="number" min="1" max={Math.max(1, product.stock)} value={quantity} disabled={!product.stock} onChange={event => setQuantity(Math.max(1, Math.min(product.stock, Number(event.target.value) || 1)))} /></label>
        <div className="button-row pdp-purchase"><AddProduct product={product} quantity={quantity} /><AddProduct product={product} quantity={quantity} buyNow variant="outline" onAdded={() => router.push('/thanh-toan')} /></div>
        <div className="button-row"><ProductActions product={product} /><Button variant="outline" size="icon" aria-label="Chia sẻ sản phẩm" onClick={share}><Share2 size={17} /></Button>{product.model && <Button asChild variant="outline"><Link href={`/3d?id=${encodeURIComponent(product.id)}`}>Xem mô hình 3D</Link></Button>}</div>
        <Link className="text-link pdp-help" href="/ho-tro#bao-hanh">Bảo hành &amp; đổi trả</Link>
      </section>
    </div>
    {fullscreen && <Dialog title={product.name} onClose={() => setFullscreen(false)}><div className="product-image fullscreen-image"><ProductImage src={images[image]} alt={imageAlt} sizes="90vw" /></div>{images.length > 1 && <div className="button-row"><Button variant="outline" onClick={() => setImage((image - 1 + images.length) % images.length)}>Ảnh trước</Button><Button variant="outline" onClick={() => setImage((image + 1) % images.length)}>Ảnh sau</Button></div>}</Dialog>}
    <ProductPairing product={product} />
    <section className="panel stack details-section pdp-specs"><h2>Thông số kỹ thuật</h2><dl className="spec-grid">{specs.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{specValue(product, key)}</dd></div>)}</dl></section>
    <section className="panel stack details-section" id="danh-gia"><h2>Đánh giá</h2>
      {reviews.length ? <ul className="review-list">{reviews.map(review => <li key={review.id}><strong>{review.name}</strong><span>{review.rating}/5</span><p>{review.body}</p>{review.photoUrl && <a href={review.photoUrl} target="_blank" rel="noopener"><Image unoptimized src={review.photoUrl} width={150} height={150} alt="Ảnh đánh giá sản phẩm" /></a>}</li>)}</ul> : <p>Chưa có đánh giá nào.</p>}
      {canReview ? <form className="stack" onSubmit={submitReview}><label>Điểm đánh giá<select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map(number => <option key={number} value={number}>{number}/5</option>)}</select></label><label>Nhận xét<textarea name="body" required rows={3} /></label><label>Ảnh tùy chọn · tối đa 3 MiB<input type="file" name="photo" accept="image/jpeg,image/webp,image/png" /></label><label><input type="checkbox" name="removePhoto" value="true" /> Xóa ảnh đã gửi</label>{reviewError && <p className="form-error" role="alert">{reviewError}</p>}<div><Button type="submit" disabled={reviewBusy}>Gửi đánh giá</Button></div></form> : snapshot.user
        ? <p>Bạn có thể đánh giá sau khi đã thanh toán và nhận sản phẩm.</p>
        : <Link className="text-link" href="/tai-khoan">Đăng nhập để gửi đánh giá</Link>}
    </section>
    {related.length > 0 && <section className="stack details-section"><h2>Có thể bạn thích</h2><div className="product-grid">{related.map(item => <ProductCard key={item.id} product={item} />)}</div></section>}
    <RecentlyViewed current={product.id} />
  </div>
}
