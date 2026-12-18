'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Line } from '@/types/forge'

interface GuestState {
  items: Line[]
  mergeId: string | null
  prepareMerge: () => string
  wishlist: string[]
  compare: string[]
  setItems: (items: Line[]) => void
  toggleWish: (id: string) => void
  toggleCompare: (id: string) => void
}

function validItems(value: unknown): Line[] {
  if (!Array.isArray(value)) return []
  const lines = new Map<string, number>()
  for (const item of value.slice(0, 200)) {
    if (!item || typeof item.productId !== 'string' || !item.productId.length || item.productId.length > 100 ||
        !Number.isInteger(item.quantity) || item.quantity < 1) continue
    lines.set(item.productId, Math.min(999, item.quantity + (lines.get(item.productId) ?? 0)))
  }
  return [...lines].slice(0, 100).map(([productId, quantity]) => ({ productId, quantity }))
}

function validIds(value: unknown, limit = 100) {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string =>
    typeof id === 'string' && id.length > 0 && id.length <= 100))].slice(0, limit) : []
}

export const useGuest = create<GuestState>()(persist((set, get) => ({
  items: [], wishlist: [], compare: [], mergeId: null,
  setItems: items => set({ items: validItems(items), mergeId: items.length ? crypto.randomUUID() : null }),
  prepareMerge: () => {
    const mergeId = get().mergeId ?? crypto.randomUUID()
    set({ mergeId })
    return mergeId
  },
  toggleWish: id => set(state => ({ wishlist: state.wishlist.includes(id) ? state.wishlist.filter(value => value !== id) : [...state.wishlist, id] })),
  toggleCompare: id => set(state => ({ compare: state.compare.includes(id) ? state.compare.filter(value => value !== id) : state.compare.length < 3 ? [...state.compare, id] : state.compare })),
}), {
  name: 'forge-guest-v1',
  skipHydration: true,
  partialize: ({ items, wishlist, compare, mergeId }) => ({ items, wishlist, compare, mergeId }),
  merge: (value, state) => {
    const persisted = (value ?? {}) as Partial<GuestState>
    return {
      ...state, items: validItems(persisted.items), wishlist: validIds(persisted.wishlist), compare: validIds(persisted.compare, 3),
      mergeId: typeof persisted.mergeId === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(persisted.mergeId)
        ? persisted.mergeId : null,
    }
  },
}))
