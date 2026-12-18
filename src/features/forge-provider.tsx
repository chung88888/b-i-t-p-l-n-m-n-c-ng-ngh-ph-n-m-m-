'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Line, Product, Snapshot } from '@/types/forge'
import { useGuest } from '@/store/guest'
import { getClientSnapshot, mutate } from './api'

interface ForgeState {
  snapshot: Snapshot
  items: Line[]
  wishlist: string[]
  ready: boolean
  busy: boolean
  changeQuantity: (product: Product, quantity: number, increment?: boolean) => Promise<void>
  toggleWish: (id: string) => Promise<void>
  refresh: () => Promise<Snapshot>
  clearCart: () => void
  notify: (message: string) => void
}

const ForgeContext = createContext<ForgeState | null>(null)

export function ForgeProvider({ initial, children }: { initial: Snapshot; children: ReactNode }) {
  const [snapshot, setSnapshot] = useState(initial)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState('')
  const mutation = useRef(false)
  const merging = useRef(false)
  const guestItems = useGuest(state => state.items)
  const guestWishlist = useGuest(state => state.wishlist)
  const items = snapshot.user ? snapshot.cart : guestItems
  const wishlist = snapshot.user ? snapshot.wishlist : guestWishlist

  useEffect(() => { void Promise.resolve(useGuest.persist.rehydrate()).finally(() => setReady(true)) }, [])
  useEffect(() => { setSnapshot(initial) }, [initial])
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => notify(''), 4200)
    return () => window.clearTimeout(timeout)
  }, [notice])

  async function refresh() {
    const latest = await getClientSnapshot()
    setSnapshot(latest)
    return latest
  }

  useEffect(() => {
    if (!ready || !snapshot.user || !guestItems.length || merging.current) return
    merging.current = true
    setBusy(true)
    void mutate('mergeCart', { items: guestItems }).then(() => {
      useGuest.getState().setItems([])
      return refresh()
    }).catch(error => notify(error.message)).finally(() => {
      merging.current = false
      setBusy(false)
    })
  }, [ready, snapshot.user?.id, guestItems])

  async function changeQuantity(product: Product, requested: number, increment = false) {
    if (mutation.current || merging.current) throw new Error('Giỏ hàng đang cập nhật.')
    const existing = items.find(line => line.productId === product.id)?.quantity ?? 0
    const quantity = Math.max(0, Math.min(product.stock, increment ? existing + requested : requested))
    if (!quantity && requested > 0) throw new Error('Sản phẩm hiện hết hàng.')
    if (increment && quantity === existing) throw new Error('Bạn đã thêm đủ số lượng còn trong kho.')
    const updated = items.filter(line => line.productId !== product.id)
    if (quantity) updated.push({ productId: product.id, quantity })
    if (!snapshot.user) {
      useGuest.getState().setItems(updated)
      return
    }
    mutation.current = true
    setBusy(true)
    try {
      await mutate('cart', { items: updated })
      await refresh()
    } finally {
      mutation.current = false
      setBusy(false)
    }
  }

  async function toggleWish(id: string) {
    try {
      if (snapshot.user) {
        await mutate('wishlist', { productId: id })
        await refresh()
      } else useGuest.getState().toggleWish(id)
    } catch (error) { notify(error instanceof Error ? error.message : 'Không cập nhật được yêu thích.') }
  }

  function clearCart() {
    useGuest.getState().setItems([])
    setSnapshot(current => ({ ...current, cart: [] }))
  }

  return <ForgeContext.Provider value={{ snapshot, items, wishlist, ready, busy, changeQuantity, toggleWish, refresh, clearCart, notify }}>
    {children}
    <div className="toast-region" role="status" aria-live="polite">{notice && <span>{notice}</span>}</div>
  </ForgeContext.Provider>
}

export function useForge() {
  const context = useContext(ForgeContext)
  if (!context) throw new Error('ForgeProvider is required')
  return context
}
