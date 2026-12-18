import { auth } from '../auth'
import { db } from '../lib/db'
import type { Profile } from '../types/forge'

export const profileSelect = {
  id: true, name: true, email: true, phone: true, role: true, disabled: true,
} as const

export async function sessionProfile(): Promise<Profile | null> {
  const session = await auth()
  if (!session?.user.id) return null
  return db.user.findUnique({ where: { id: session.user.id }, select: profileSelect })
}
