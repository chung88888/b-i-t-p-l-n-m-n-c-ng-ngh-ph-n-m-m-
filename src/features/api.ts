import type { Snapshot } from '@/types/forge'

async function read<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error ?? 'Không tải được dữ liệu. Vui lòng thử lại.')
  return data as T
}

export async function getClientSnapshot() {
  return read<Snapshot>(await fetch('/api/forge', { cache: 'no-store' }))
}

export async function mutate<T = { ok: true }>(action: string, fields: Record<string, unknown> = {}) {
  return read<T>(await fetch('/api/forge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...fields }) }))
}
