import { redirect } from 'next/navigation'
import { sessionProfile } from '@/services/session'
import { AdminLogin } from '@/components/admin/login'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  const user = await sessionProfile()
  if (user?.role === 'ADMIN' && !user.disabled) redirect('/admin')
  return <AdminLogin forbidden={Boolean(user)} />
}
