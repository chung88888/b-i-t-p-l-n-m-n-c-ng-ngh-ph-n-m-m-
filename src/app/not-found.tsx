import Link from 'next/link'
import { Button } from '@/components/ui/button'
export default function NotFound() {
  return <div className="page-shell stack"><h1>Trang không tồn tại</h1><p>Trang này có thể đã được di chuyển.</p><div><Button asChild><Link href="/san-pham">Xem danh mục</Link></Button></div></div>
}
