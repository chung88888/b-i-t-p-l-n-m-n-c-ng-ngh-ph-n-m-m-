import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ProductCard } from '@/components/product-card'
import { snapshotForRequest } from '@/features/snapshot'

export const metadata = { title: 'Bộ sưu tập' }
export default async function CollectionsPage() {
  const { products } = await snapshotForRequest()
  const models = products.filter(product => product.active && product.category === 'Mô hình')
  const series = [...new Set(models.map(product => product.series).filter(Boolean))]
  return <div className="page-shell stack"><div className="page-heading"><h1>Bộ sưu tập</h1><p>Khám phá mô hình theo từng series Gundam.</p><div><Button asChild variant="outline"><Link href="/hangar">Mở hangar của tôi</Link></Button></div></div>{series.map(name => <section key={name} className="collection-section"><div className="shelf-heading"><h2>{name}</h2><Link href={`/san-pham?series=${encodeURIComponent(name)}`}>Xem cả series</Link></div><div className="product-grid">{models.filter(product => product.series === name).slice(0, 4).map(product => <ProductCard key={product.id} product={product} />)}</div></section>)}</div>
}
