import Link from 'next/link'
import { Admin } from '@/features/admin'
import { snapshotForRequest } from '@/features/snapshot'
import { Button } from '@/components/ui/button'
export const metadata = { title: 'Quản trị' }
export default async function AdminPage() {
  const { user } = await snapshotForRequest()
  if (user?.role !== 'ADMIN' || user.disabled) return <div className="page-shell"><div className="empty-state"><h1>Quản trị</h1><p>Đăng nhập bằng tài khoản quản trị để tiếp tục.</p><Button asChild><Link href="/tai-khoan">Mở tài khoản</Link></Button></div></div>
  return <Admin />
}
