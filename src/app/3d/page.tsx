import Link from 'next/link'
import { ModelViewer } from '@/components/model-viewer'
import { snapshotForRequest } from '@/features/snapshot'

export const metadata = { title: 'Trải nghiệm 3D' }
export default async function ViewerPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const [{ id }, snapshot] = await Promise.all([searchParams, snapshotForRequest()])
  const products = snapshot.products.filter(product => product.active && product.model)
  const current = products.find(product => product.id === id)
  return <div className="page-shell stack"><div className="page-heading"><h1>Trải nghiệm 3D</h1><p>{current?.name ?? 'Mecha minh họa Gundam Forge'}</p></div><div className="viewer-page"><ModelViewer model={current?.model ?? 'demo'} poster={current?.images[0] ?? '/images/hero.webp'} /></div>{products.length > 0 && <nav className="button-row model-links" aria-label="Chọn mô hình"><Link className="text-link" href="/3d">Mecha minh họa</Link>{products.map(product => <Link className="text-link" key={product.id} href={`/3d?id=${product.id}`} aria-current={current?.id === product.id ? 'page' : undefined}>{product.name}</Link>)}</nav>}</div>
}
