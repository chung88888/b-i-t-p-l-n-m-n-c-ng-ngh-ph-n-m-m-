import Link from 'next/link'
import { ArrowRight, PackageOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return <div className="forge-store"><div className="page-shell"><div className="empty-state status-page">
    <PackageOpen size={31} aria-hidden="true" />
    <h1>Không tìm thấy trang</h1><p>Đường dẫn có thể đã thay đổi. Bạn có thể tiếp tục từ danh mục hoặc trang chủ.</p>
    <div className="button-row"><Button asChild><Link href="/san-pham">Xem danh mục <ArrowRight size={17} /></Link></Button><Button asChild variant="outline"><Link href="/">Về trang chủ</Link></Button></div>
  </div></div></div>
}
