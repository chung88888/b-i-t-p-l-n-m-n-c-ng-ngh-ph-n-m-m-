'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Line } from '@/types/forge'

interface GuestState {
  items: Line[]
  wishlist: string[]
  compare: string[]
  setItems: (items: Line[]) => void
  toggleWish: (id: string) => void
  toggleCompare: (id: string) => void
}

export const useGuest = create<GuestState>()(persist(set => ({
  items: [], wishlist: [], compare: [],
  setItems: items => set({ items }),
  toggleWish: id => set(state => ({ wishlist: state.wishlist.includes(id) ? state.wishlist.filter(value => value !== id) : [...state.wishlist, id] })),
  toggleCompare: id => set(state => ({ compare: state.compare.includes(id) ? state.compare.filter(value => value !== id) : state.compare.length < 3 ? [...state.compare, id] : state.compare })),
}), { name: 'forge-guest-v1', skipHydration: true }))
