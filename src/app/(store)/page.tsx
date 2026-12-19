import Link from 'next/link'
import { ArrowRight, Box, CreditCard, GitCompareArrows, Hammer, Truck } from 'lucide-react'
import type { Product } from '@/types/forge'
import { Hero } from '@/components/hero'
import { StudioFeature } from '@/components/studio-feature'
import { RecentlyViewed } from '@/components/recently-viewed'
import { ProductCard, ProductImage } from '@/components/product-card'
import { Button } from '@/components/ui/button'
import { snapshotForRequest } from '@/features/snapshot'

function ProductShelf({ id, title, products, href }: { id?: string; title: string; products: Product[]; href: string }) {
  return <section className="home-shelf section-width" id={id}>
    <div className="shelf-heading"><h2>{title}</h2><Link href={href}>Xem tất cả <ArrowRight size={17} /></Link></div>
    {products.length ? <div className="product-grid">{products.slice(0, 4).map(product => <ProductCard key={product.id} product={product} />)}</div> : <p className="muted">Sản phẩm đang được cập nhật.</p>}
  </section>
}

export default async function Home() {
  const snapshot = await snapshotForRequest()
  const active = snapshot.products.filter(product => product.active)
  const models = active.filter(product => product.category === 'Mô hình')
  const flash = active.filter(p=>p.flashSale?.price===p.price)
  const popular = [...models].sort((a, b) => b.sold - a.sold)
  const recent = [...active].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const accessories = active.filter(product => product.category !== 'Mô hình')
  const grades = [...new Set(models.map(product => product.grade).filter(Boolean))]
  const series = [...new Set(models.map(product => product.series).filter(Boolean))]

  return <div className="forge-home">
    <Hero productId={models[0]?.id} />
    <div className="home-index" aria-label="Khám phá cửa hàng"><div className="section-width">
      <a href="#noi-bat">Nổi bật</a><a href="#moi-ve">Mới về</a><a href="#grade">Theo grade</a><a href="#phu-kien">Dụng cụ & phụ kiện</a><Link href="/goi-y">Chọn kit đầu tiên <ArrowRight size={16} /></Link>
    </div></div>
    {flash.length>0 && <ProductShelf title="Flash sale" products={flash} href="/san-pham?flash=1" />}
    <ProductShelf id="noi-bat" title="Mô hình nổi bật" products={popular} href="/san-pham?category=M%C3%B4+h%C3%ACnh&sort=popular" />
    <StudioFeature />
    <section className="section-width grade-section" id="grade"><div className="shelf-heading"><h2>Chọn theo grade</h2><Link href="/huong-dan">Hướng dẫn lắp ráp <ArrowRight size={17} /></Link></div><div className="grade-grid">{grades.map(grade => {
      const example = models.find(product => product.grade === grade)
      return <Link key={grade} href={`/san-pham?grade=${encodeURIComponent(grade)}`}><div className="product-image"><ProductImage src={example?.images[0]} alt="" /></div><span>{grade}<ArrowRight size={18} /></span></Link>
    })}</div></section>
    <ProductShelf id="moi-ve" title="Hàng mới về" products={recent} href="/san-pham?sort=new" />
    <div className="section-width feature-ribbon"><div><h2>Tìm kit để bắt đầu</h2><p>Trả lời 5 câu hỏi để xem mô hình theo ngân sách và kinh nghiệm lắp ráp của bạn.</p></div><Button asChild><Link href="/goi-y">Tìm mô hình phù hợp <ArrowRight size={17} /></Link></Button></div>
    <ProductShelf title="Bán chạy" products={popular.filter(product => product.sold > 0)} href="/san-pham?sort=popular" />
    <ProductShelf title="Đang giảm giá" products={active.filter(product => product.oldPrice && product.oldPrice > product.price)} href="/san-pham?sale=1" />
    <ProductShelf title="Đặt trước" products={active.filter(product => product.preorder)} href="/san-pham?preorder=1" />
    <ProductShelf title="Dụng cụ & phụ kiện" id="phu-kien" products={accessories} href="/san-pham?accessories=1" />
    <section className="section-width home-shelf"><div className="shelf-heading"><h2>Khám phá theo series</h2></div><div className="series-links">{series.map(value => <Link key={value} href={`/san-pham?series=${encodeURIComponent(value)}`}>{value}<ArrowRight size={17} /></Link>)}</div></section>
    {snapshot.banners.some(banner => /^\/(?!\/)/.test(banner.href) || /^https?:\/\//i.test(banner.href)) && <section className="section-width home-shelf"><div className="shelf-heading"><h2>Tin từ Gundam Forge</h2></div><div className="columns">{snapshot.banners.filter(banner => /^\/(?!\/)/.test(banner.href) || /^https?:\/\//i.test(banner.href)).map(banner => <Link className="banner-link" href={banner.href} key={banner.id}><div className="product-image"><ProductImage src={banner.image} alt="" /></div><strong>{banner.title}</strong><ArrowRight size={18} /></Link>)}</div></section>}
    <RecentlyViewed />
    <section id="chinh-sach" className="policy-strip"><div className="section-width"><h2>Giao hàng và thanh toán</h2><ul><li><Truck /><div><strong>Giao hàng toàn quốc</strong><span>Miễn phí vận chuyển từ 1.500.000 ₫.</span></div></li><li><CreditCard /><div><strong>Thanh toán linh hoạt</strong><span>COD hoặc chuyển khoản ở chế độ thử nghiệm.</span></div></li><li><Box /><div><strong>Theo dõi đơn hàng</strong><span>Xem trạng thái đơn trong tài khoản của bạn.</span></div></li></ul></div></section>
    <section className="section-width about-forge"><div><h2>Về Gundam Forge</h2><p>Gundam Forge là nơi chọn mô hình, chuẩn bị dụng cụ và theo dõi các kit bạn đang lắp. Tìm một kit phù hợp, lưu thông số để so sánh, rồi đưa mô hình đã hoàn thành vào hangar của bạn.</p></div><div className="button-row"><Button asChild variant="outline"><Link href="/so-sanh"><GitCompareArrows size={17} /> So sánh kit</Link></Button><Button asChild variant="outline"><Link href="/hangar"><Hammer size={17} /> Mở hangar</Link></Button></div></section>
  </div>
}
