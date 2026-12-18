'use client'

import Link from 'next/link'
import { CircleAlert, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="page-shell"><div className="empty-state status-page">
    <CircleAlert size={31} aria-hidden="true" />
    <h1>Không tải được trang</h1><p>Kiểm tra kết nối rồi thử lại.</p>
    <div className="button-row"><Button onClick={reset}><RotateCw size={17} /> Thử lại</Button><Button asChild variant="outline"><Link href="/">Về trang chủ</Link></Button></div>
  </div></div>
}
