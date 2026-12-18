import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ProductCard, ProductImage } from '@/components/product-card'
import { snapshotForRequest } from '@/features/snapshot'

export const metadata = { title: 'Bộ sưu tập' }

export default async function CollectionsPage() {
  const { products } = await snapshotForRequest()
  const models = products.filter(product => product.active && product.category === 'Mô hình')
  const series = [...new Set(models.map(product => product.series).filter(Boolean))].map(name => ({
    name, products: models.filter(product => product.series === name),
  }))
  return <div className="page-shell collections-page">
    <header className="page-heading">
      <h1>Bộ sưu tập</h1><p>Khám phá mô hình theo từng series Gundam.</p>
      <div><Button asChild variant="outline"><Link href="/hangar">Mở hangar của tôi <ArrowUpRight size={17} /></Link></Button></div>
    </header>
    {series.length ? <>
      <nav className="collection-index" aria-label="Các series">
        {series.map(({ name, products }) => <a key={name} href={`#series-${products[0].id}`}>
          <div className="product-image"><ProductImage src={products[0].images[0]} alt="" sizes="(max-width: 640px) 45vw, (max-width: 1000px) 30vw, 22vw" /></div>
          <div><span>{name}</span><small>{products.length} mô hình</small><ArrowUpRight size={18} /></div>
        </a>)}
      </nav>
      {series.map(({ name, products }) => <section key={name} id={`series-${products[0].id}`} className="collection-section">
        <div className="shelf-heading"><h2>{name}</h2><Link href={`/san-pham?series=${encodeURIComponent(name)}`}>Xem cả series <ArrowUpRight size={17} /></Link></div>
        <div className="product-grid">{products.slice(0, 4).map(product => <ProductCard key={product.id} product={product} />)}</div>
      </section>)}
    </> : <div className="empty-state"><h2>Chưa có bộ sưu tập</h2><Link className="text-link" href="/san-pham">Xem danh mục sản phẩm</Link></div>}
  </div>
}
