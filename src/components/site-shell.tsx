'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, ChevronDown, Heart, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react'
import { useForge } from '@/features/forge-provider'
import { ProductImage } from './product-card'
import { CartDrawer } from './cart-drawer'
import { Button } from './ui/button'
import { Dialog } from './ui/dialog'
import SearchPanel from '@/components/search/SearchPanel'

const menu = [
  ['Bộ sưu tập', '/bo-suu-tap'], ['Trải nghiệm 3D', '/3d'], ['Hướng dẫn', '/huong-dan'], ['Tin tức', '/tin-tuc'],
]
const market = [
  ['Mô hình', '/san-pham?category=M%C3%B4+h%C3%ACnh'], ['Dụng cụ & phụ kiện', '/san-pham?accessories=1'], ['Mới về', '/san-pham?sort=new'],
  ['Đang giảm giá', '/san-pham?sale=1'], ['Đặt trước', '/san-pham?preorder=1'],
]

export function Brand() {
  return <Link href="/" className="brand" aria-label="Gundam Forge, trang chủ">
    <svg aria-hidden="true" viewBox="0 0 40 40" width="36" height="36" fill="none">
      <path fill="currentColor" d="M3 8 11 2h26v7H14l-4 4v14l4 4h9v-6h-8v-7h15v20H11l-8-6V8Z"/>
      <path fill="currentColor" d="M32 12h5v26h-5z"/>
    </svg>
    <span>GUNDAM<strong>FORGE</strong></span>
  </Link>
}

export function Header() {
  const pathname = usePathname()
  return <Navigation key={pathname} pathname={pathname} />
}

function Navigation({ pathname }: { pathname: string }) {
  const { snapshot, items, wishlist } = useForge()
  const [overlay, setOverlay] = useState<'search' | 'cart' | null>(null)
  const [mobile, setMobile] = useState(false)
  const [mega, setMega] = useState(false)
  const header = useRef<HTMLElement>(null)
  const megaButton = useRef<HTMLButtonElement>(null)
  const mobileButton = useRef<HTMLButtonElement>(null)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const models = snapshot.products.filter(product => product.active && product.category === 'Mô hình')
  const grades = [...new Set(models.map(product => product.grade).filter(Boolean))]
  const featured = models.find(product => product.images[0] && product.stock > 0)
  const closeMenu = () => { setMobile(false); setMega(false) }
  const closeOverlay = () => setOverlay(null)
  const current = (href: string) => pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined

  useEffect(() => {
    if (!mega && !mobile) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) {
        setMobile(false)
        setMega(false)
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (mega) {
        setMega(false)
        megaButton.current?.focus()
      } else {
        setMobile(false)
        mobileButton.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [mega, mobile])

  return <>
    <div className="site-top"><Link href="/ho-tro#giao-hang">Giao hàng toàn quốc <span>·</span> Miễn phí từ 1.500.000 ₫ <ArrowUpRight size={12} /></Link></div>
    <header className="site-header" ref={header}>
      <div className="nav-inner">
        <Button ref={mobileButton} className="mobile-menu" variant="ghost" size="icon" aria-label="Menu" aria-expanded={mobile} aria-controls="primary-nav" onClick={() => { setMobile(!mobile); setMega(false) }}>{mobile ? <X /> : <Menu />}</Button>
        <Brand />
        <nav id="primary-nav" className={mobile ? 'main-nav is-open' : 'main-nav'} aria-label="Điều hướng chính">
          <div className="market-nav">
            <Link href="/san-pham" aria-current={current('/san-pham')} onClick={closeMenu}>Danh mục</Link>
            <Button ref={megaButton} variant="ghost" size="icon" className="mega-trigger" aria-label={mega ? 'Đóng nhóm danh mục' : 'Mở nhóm danh mục'} aria-controls="market-menu" aria-expanded={mega} onClick={() => setMega(!mega)}><ChevronDown size={17} /></Button>
            {mega && <div className="market-menu" id="market-menu">
              <div className="section-width market-grid">
                <section><h2>Danh mục</h2>{market.map(([label, href]) => <Link key={href} href={href} onClick={closeMenu}>{label} <ArrowUpRight size={14} /></Link>)}</section>
                <section><h2>Theo grade</h2><div className="market-grades">{grades.map(grade => <Link key={grade} href={`/san-pham?grade=${encodeURIComponent(grade)}`} onClick={closeMenu}>{grade} <ArrowUpRight size={14} /></Link>)}</div></section>
                {featured && <Link className="market-featured" href={`/san-pham/${featured.id}`} onClick={closeMenu}><div className="product-image"><ProductImage src={featured.images[0]} alt="" sizes="270px" /></div><span>{featured.name} <ArrowUpRight size={16} /></span></Link>}
              </div>
            </div>}
          </div>
          {menu.map(([label, href]) => <Link key={href} href={href} aria-current={current(href)} onClick={closeMenu}>{label}</Link>)}
          <Link className="mobile-utility" href="/yeu-thich" onClick={closeMenu}>Yêu thích ({wishlist.length})</Link>
          {snapshot.user?.role === 'ADMIN' && <Link href="/admin" onClick={closeMenu}>Quản trị</Link>}
        </nav>
        <div className="nav-actions">
          <Button variant="ghost" size="icon" aria-label="Tìm kiếm" onClick={() => { closeMenu(); setOverlay('search') }}><Search size={20} /></Button>
          <Button asChild variant="ghost" size="icon" className="nav-wishlist"><Link href="/yeu-thich" aria-label={`Yêu thích, ${wishlist.length} sản phẩm`}><Heart size={20} /></Link></Button>
          <Button asChild variant="ghost" size="icon"><Link href="/tai-khoan" aria-label="Tài khoản"><UserRound size={20} /></Link></Button>
          <Button variant="ghost" size="icon" aria-label={`Giỏ hàng, ${count} sản phẩm`} onClick={() => { closeMenu(); setOverlay('cart') }}><ShoppingBag size={20} />{count > 0 && <span className="nav-count" aria-hidden="true">{count}</span>}</Button>
        </div>
      </div>
    </header>
    {overlay === 'search' && <Dialog title="Tìm mô hình hoặc phụ kiện" onClose={closeOverlay} initialFocus='[role="combobox"]'><SearchPanel onClose={closeOverlay} /></Dialog>}
    {overlay === 'cart' && <CartDrawer onClose={closeOverlay} />}
  </>
}

export function Footer() {
  return <footer className="site-footer">
    <div className="section-width footer-grid">
      <div><Brand /><p>Không gian dành cho người yêu thích lắp ráp, trưng bày và khám phá Gunpla.</p><a href="#main" className="footer-top"><ArrowUp size={16} /> Về đầu trang</a></div>
      <div><h2>Khám phá</h2><Link href="/san-pham">Danh mục</Link><Link href="/bo-suu-tap">Bộ sưu tập</Link><Link href="/3d">Trải nghiệm 3D</Link><Link href="/goi-y">Tìm kit phù hợp</Link><Link href="/huong-dan">Hướng dẫn lắp ráp</Link></div>
      <div><h2>Không gian của bạn</h2><Link href="/tai-khoan">Tài khoản và đơn hàng</Link><Link href="/hangar">Hangar cá nhân</Link><Link href="/yeu-thich">Sản phẩm yêu thích</Link><Link href="/so-sanh">So sánh mô hình</Link></div>
      <div><h2>Hỗ trợ</h2><Link href="/gio-hang">Kiểm tra giỏ hàng</Link><Link href="/ho-tro#giao-hang">Giao hàng và thanh toán</Link><Link href="/ho-tro#bao-hanh">Bảo hành và đổi trả</Link><Link href="/ho-tro">Câu hỏi thường gặp</Link></div>
    </div>
    <div className="section-width footer-bottom"><span>© Gundam Forge</span><span>Ảnh sản phẩm mang tính minh họa.</span></div>
  </footer>
}
