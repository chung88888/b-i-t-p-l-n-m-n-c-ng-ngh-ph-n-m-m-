import type { Metadata } from 'next'
import { Catalog } from '@/features/catalog'
import { snapshotForRequest } from '@/features/snapshot'

export const metadata: Metadata = { title: 'Danh mục sản phẩm' }

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [snapshot, params] = await Promise.all([snapshotForRequest(), searchParams])
  return <Catalog products={snapshot.products.filter(product => product.active)} params={params} />
}
