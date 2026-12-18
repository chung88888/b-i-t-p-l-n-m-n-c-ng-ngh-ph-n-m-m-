'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowUpRight, Box, Heart, Menu, Search, ShoppingBag, UserRound } from 'lucide-react'
import { useForge } from '@/features/forge-provider'
import { normalize } from '@/lib/utils'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'

const menu = [
  ['Danh mục', '/san-pham'], ['Bộ sưu tập', '/bo-suu-tap'], ['Trải nghiệm 3D', '/3d'], ['Hướng dẫn', '/huong-dan'], ['Tin tức', '/tin-tuc'],
]

export function Brand() {
  return <Link href="/" className="brand" aria-label="Gundam Forge, trang chủ"><svg aria-hidden="true" viewBox="0 0 40 40" width="36" height="36" fill="none"><path fill="currentColor" d="M20 2 39 10v9l-7 4v-8L20 9 8 15v8l12 7 7-4v8l-7 4L1 27V10L20 2Z"/><path fill="currentColor" d="m14 17 6-4 8 4v5l-8 5-6-4v-6Z"/></svg><span>GUNDAM<strong>FORGE</strong></span></Link>
}

export function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const { snapshot, items, wishlist } = useForge()
  const [search, setSearch] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [term, setTerm] = useState('')
  const suggestions = term.trim() ? snapshot.products.filter(product => product.active && normalize(`${product.name} ${product.grade} ${product.series}`).includes(normalize(term.trim()))).slice(0, 6) : []
  const count = items.reduce((sum, item) => sum + item.quantity, 0)

  return <>
    <div className="site-top"><span>Giao hàng toàn quốc</span><span>Miễn phí vận chuyển từ 1.500.000 ₫</span></div>
    <header className="site-header">
      <div className="nav-inner">
        <Button className="mobile-menu" variant="ghost" size="icon" aria-label="Menu" aria-expanded={mobile} onClick={() => setMobile(!mobile)}><Menu /></Button>
        <Brand />
        <nav className={mobile ? 'main-nav is-open' : 'main-nav'} aria-label="Điều hướng chính">
          {menu.map(([label, href]) => <Link key={href} href={href} aria-current={pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined} onClick={() => setMobile(false)}>{label}</Link>)}
          {snapshot.user?.role === 'ADMIN' && <Link href="/admin" onClick={() => setMobile(false)}>Quản trị</Link>}
        </nav>
        <div className="nav-actions">
          <Button variant="ghost" size="icon" aria-label="Tìm kiếm" onClick={() => { setSearch(true); setTerm('') }}><Search /></Button>
          <Button asChild variant="ghost" size="icon"><Link href="/yeu-thich" aria-label={`Yêu thích, ${wishlist.length} sản phẩm`}><Heart /></Link></Button>
          <Button asChild variant="ghost" size="icon"><Link href="/tai-khoan" aria-label="Tài khoản"><UserRound /></Link></Button>
          <Button asChild variant="ghost" size="icon"><Link href="/gio-hang" aria-label={`Giỏ hàng, ${count} sản phẩm`}><ShoppingBag />{count > 0 && <span className="nav-count" aria-hidden="true">{count}</span>}</Link></Button>
        </div>
      </div>
    </header>
    {search && <Dialog title="Tìm mô hình hoặc phụ kiện" onClose={() => setSearch(false)}>
      <form action="/san-pham" className="search-form" onSubmit={event => { event.preventDefault(); const query = new URLSearchParams({ q: term.trim() }); router.push(`/san-pham?${query}`); setSearch(false) }}>
        <input name="q" type="search" aria-label="Từ khóa tìm kiếm" autoFocus value={term} onChange={event => setTerm(event.target.value)} placeholder="Ví dụ RX-78-2, Real Grade…" />
        <Button type="submit" size="icon" aria-label="Tìm"><Search /></Button>
      </form>
      <ul className="search-results">{suggestions.map(product => <li key={product.id}><Link href={`/san-pham/${product.id}`} onClick={() => setSearch(false)}>{product.name}<ArrowUpRight size={16} /></Link></li>)}</ul>
      {!!term.trim() && !suggestions.length && <p className="muted" role="status">Chưa có gợi ý cho từ khóa này.</p>}
    </Dialog>}
  </>
}

export function Footer() {
  return <footer className="site-footer">
    <div className="section-width footer-grid">
      <div><Brand /><p>Không gian dành cho người thích lắp ráp, trưng bày và khám phá Gunpla.</p></div>
      <div><h2>Khám phá</h2><Link href="/san-pham">Danh mục</Link><Link href="/3d">Trải nghiệm 3D</Link><Link href="/goi-y">Tìm kit phù hợp</Link><Link href="/huong-dan">Hướng dẫn lắp ráp</Link></div>
      <div><h2>Không gian của bạn</h2><Link href="/tai-khoan">Tài khoản và đơn hàng</Link><Link href="/hangar">Hangar cá nhân</Link><Link href="/yeu-thich">Sản phẩm yêu thích</Link><Link href="/so-sanh">So sánh mô hình</Link></div>
      <div><h2>Đặt hàng</h2><Link href="/gio-hang"><Box size={16} /> Kiểm tra giỏ hàng</Link><Link href="/#chinh-sach">Giao hàng và thanh toán</Link></div>
    </div>
    <div className="section-width footer-bottom"><span>© Gundam Forge</span><span>Ảnh sản phẩm mang tính minh họa.</span></div>
  </footer>
}
