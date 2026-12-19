'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, Grid2X2, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { Product } from '@/types/forge'
import { money } from '@/lib/utils'
import { matchesProduct } from '@/lib/search'
import { ProductCard } from '@/components/product-card'
import { Button } from '@/components/ui/button'
import { useGuest } from '@/store/guest'

const fields = [ ['category', 'Danh mục'], ['grade', 'Grade'], ['series', 'Series'], ['brand', 'Thương hiệu'], ['scale', 'Tỷ lệ'], ['difficulty', 'Độ khó'], ['detail', 'Độ chi tiết'], ['hours', 'Thời gian lắp'] ] as const
const availability = [['stock', 'Còn hàng'], ['preorder', 'Đặt trước'], ['sale', 'Đang giảm giá'], ['flash','Flash sale'], ['accessories', 'Chỉ phụ kiện'], ['model', 'Có mô hình 3D']] as const
const sorts = [['new', 'Mới nhất'], ['popular', 'Bán chạy'], ['asc', 'Giá tăng dần'], ['desc', 'Giá giảm dần'], ['rating', 'Đánh giá cao'], ['name', 'Tên A–Z']] as const
const sortsBy: Record<string, (a: Product, b: Product) => number> = {
  new: (a, b) => b.createdAt.localeCompare(a.createdAt), popular: (a, b) => b.sold - a.sold, asc: (a, b) => a.price - b.price,
  desc: (a, b) => b.price - a.price, rating: (a, b) => b.rating - a.rating, name: (a, b) => a.name.localeCompare(b.name, 'vi'),
}

export function Catalog({ products, params }: { products: Product[]; params: Record<string, string | string[] | undefined> }) {
  const router = useRouter()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const count = useGuest(state => state.compare.length)
  const get = (key: string) => { const value = params[key]; return typeof value === 'string' ? value : '' }
  const query = get('q').trim()
  const min = Number(get('min') || 0)
  const max = Number(get('max') || Infinity)
  const sort = get('sort') || 'new'
  const filtered = products.filter(product => {
    if (query && !matchesProduct(product, query)) return false
    if (fields.some(([field]) => get(field) && String(product[field]) !== get(field))) return false
    if (get('stock') && product.stock <= 0) return false
    if (get('preorder') && !product.preorder) return false
    if (get('flash') && product.flashSale?.price!==product.price) return false
    if (get('sale') && !(product.oldPrice && product.oldPrice > product.price)) return false
    if (get('accessories') && product.category === 'Mô hình') return false
    if (get('model') && !product.model) return false
    return product.price >= (Number.isFinite(min) ? min : 0) && product.price <= (Number.isNaN(max) ? Infinity : max)
  }).sort(sortsBy[sort] ?? sortsBy.new)
  const pages = Math.max(1, Math.ceil(filtered.length / 12))
  const page = Math.max(1, Math.min(pages, Math.floor(Number(get('page')) || 1)))
  const pageItems = filtered.slice((page - 1) * 12, page * 12)
  const base = new URLSearchParams()
  Object.keys(params).forEach(key => { if (get(key)) base.set(key, get(key)) })
  const tags = [
    ...fields.map(([key, label]) => ({ key, label: `${label} ${get(key)}` })),
    ...availability.map(([key, label]) => ({ key, label })),
    { key: 'q', label: `Từ khóa “${query}”` },
    { key: 'min', label: `Từ ${money(min)}` },
    { key: 'max', label: `Đến ${money(max)}` },
  ].filter(({ key }) => get(key))
  function withoutFilter(key: string) {
    const next = new URLSearchParams(base)
    next.delete(key)
    next.delete('page')
    return next.size ? `/san-pham?${next}` : '/san-pham'
  }
  function pageHref(next: number) { const url = new URLSearchParams(base); url.set('page', String(next)); return `/san-pham?${url}` }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new URLSearchParams()
    new FormData(event.currentTarget).forEach((value, key) => { if (typeof value === 'string' && value.trim()) next.set(key, value.trim()) })
    router.push(`/san-pham?${next}`)
    setFiltersOpen(false)
  }
  return <div className="page-shell catalog-page">
    <div className="page-heading"><h1>Danh mục sản phẩm</h1><p>Tìm mô hình theo grade, dòng phim hoặc ngân sách.</p></div>
    <div className="catalog-layout">
      <aside className="filter-sidebar" aria-label="Lọc danh mục">
        <Button className="filter-toggle" variant="outline" aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
          <SlidersHorizontal size={18} /> Bộ lọc {tags.length > 0 && <span>({tags.length})</span>} <ChevronDown size={17} />
        </Button>
        <form key={base.toString()} id="catalog-filters" className={filtersOpen ? 'panel filters is-open' : 'panel filters'} onSubmit={submit}>
        <h2><SlidersHorizontal size={19} /> Bộ lọc</h2>
        <label>Tìm kiếm<input type="search" name="q" maxLength={120} defaultValue={get('q')} placeholder="Tên mô hình…" /></label>
        {fields.map(([field, label]) => <label key={field}>{label}<select name={field} aria-label={label} defaultValue={get(field)}><option value="">Tất cả</option>{[...new Set(products.map(product => String(product[field])).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true })).map(value => <option key={value}>{value}</option>)}</select></label>)}
        <fieldset><legend>Khoảng giá (₫)</legend><div className="columns"><input name="min" type="number" aria-label="Giá thấp nhất" min="0" placeholder="Từ" defaultValue={get('min')} /><input name="max" type="number" aria-label="Giá cao nhất" min="0" placeholder="Đến" defaultValue={get('max')} /></div></fieldset>
        <fieldset><legend>Tình trạng</legend>{availability.map(([key, label]) => <label className="check-label" key={key}><input name={key} type="checkbox" value="1" defaultChecked={Boolean(get(key))} />{label}</label>)}</fieldset>
        <Button type="submit"><Search size={16} /> Áp dụng</Button>
        <Link className="text-link" href="/san-pham" onClick={() => setFiltersOpen(false)}>Xóa bộ lọc</Link>
        </form>
      </aside>
      <section aria-label="Kết quả tìm kiếm" className="stack">
        <div className="catalog-bar"><span role="status">{filtered.length} sản phẩm</span><div className="button-row">
          {count > 0 && <Button asChild variant="outline" size="small"><Link href="/so-sanh">So sánh ({count})</Link></Button>}
          <select aria-label="Sắp xếp" name="sort" form="catalog-filters" value={sortsBy[sort] ? sort : 'new'} onChange={event => { const next = new URLSearchParams(base); next.set('sort', event.target.value); next.delete('page'); router.push(`/san-pham?${next}`) }}>{sorts.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
          <Button variant="outline" size="icon" aria-label="Dạng lưới" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 size={17} /></Button><Button variant="outline" size="icon" aria-label="Dạng danh sách" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={18} /></Button>
        </div></div>
        {!!tags.length && <ul className="filter-tags" aria-label="Bộ lọc đang áp dụng">
          {tags.map(({ key, label }) => <li key={key}><Link href={withoutFilter(key)} aria-label={`Bỏ bộ lọc ${label}`}>{label} <X size={15} /></Link></li>)}
          {tags.length > 1 && <li><Link className="filter-reset" href="/san-pham">Xóa tất cả</Link></li>}
        </ul>}
        {pageItems.length ? <div key={base.toString()} className={`product-grid catalog-results ${layout === 'list' ? 'list-view' : ''}`}>{pageItems.map(product => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state"><h2>Không tìm thấy sản phẩm</h2><p>Thử dùng từ khóa ngắn hơn hoặc xóa bớt bộ lọc.</p><Button asChild variant="outline"><Link href="/san-pham">Xem toàn bộ danh mục</Link></Button></div>}
        {pages > 1 && <nav className="pagination" aria-label="Trang kết quả">{Array.from({ length: pages }, (_, index) => index + 1).map(number => <Link key={number} aria-current={number === page ? 'page' : undefined} href={pageHref(number)}>{number}</Link>)}</nav>}
      </section>
    </div>
  </div>
}
