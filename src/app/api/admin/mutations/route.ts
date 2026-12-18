import { adminBody, adminError, adminJson, requireAdmin } from '@/services/admin-portal/access'
import { runAdminMutation } from '@/services/admin-portal/mutations'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const user = await requireAdmin()
    await runAdminMutation(await adminBody(request), user.id)
    return adminJson({ ok: true })
  } catch (error) {
    return adminError(error)
  }
}
