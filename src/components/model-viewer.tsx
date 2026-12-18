'use client'

import dynamic from 'next/dynamic'
const Viewer = dynamic(() => import('@/components/three/Viewer'), { ssr: false, loading: () => <p className="panel" role="status">Đang tải trình xem 3D…</p> })

export function ModelViewer({ model, poster }: { model: string; poster: string }) {
  return <Viewer model={model} poster={poster} />
}
