import { notFound } from 'next/navigation'
import { ProductDetail } from '@/features/product-detail'
import { snapshotForRequest } from '@/features/snapshot'

type Route = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Route) {
  const [{ id }, snapshot] = await Promise.all([params, snapshotForRequest()])
  const product = snapshot.products.find(item => item.id === id && item.active)
  return product ? { title: product.name, description: product.description } : { title: 'Sản phẩm' }
}

export default async function ProductPage({ params }: Route) {
  const [{ id }, snapshot] = await Promise.all([params, snapshotForRequest()])
  const product = snapshot.products.find(item => item.id === id && item.active)
  if (!product) notFound()
  const related = snapshot.products.filter(item => item.active && item.id !== id && (item.series === product.series || item.grade === product.grade)).slice(0, 4)
  return <ProductDetail key={product.id} product={product} related={related} />
}
