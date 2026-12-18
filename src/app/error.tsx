'use client'
import { Button } from '@/components/ui/button'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="page-shell stack"><h1>Không tải được trang</h1><p>Kiểm tra kết nối rồi thử lại.</p><div><Button onClick={reset}>Thử lại</Button></div></div>
}
