'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { useForge } from '@/features/forge-provider'
import { ProductCard } from './product-card'

const storageKey = 'forge.recently-viewed'
const updateEvent = 'forge-recently-viewed'
const empty = '[]'

function read() {
  try { return window.localStorage.getItem(storageKey) ?? empty }
  catch { return empty }
}

function ids(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 12) : []
  } catch { return [] }
}

function subscribe(update: () => void) {
  window.addEventListener('storage', update)
  window.addEventListener(updateEvent, update)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener(updateEvent, update)
  }
}

export function RecentlyViewed({ current }: { current?: string }) {
  const { snapshot } = useForge()
  const history = ids(useSyncExternalStore(subscribe, read, () => empty))
  useEffect(() => {
    if (!current) return
    try {
      const history = ids(read())
      if (history[0] === current) return
      window.localStorage.setItem(storageKey, JSON.stringify([current, ...history.filter(id => id !== current)].slice(0, 12)))
      window.dispatchEvent(new Event(updateEvent))
    } catch { /* Storage is optional on shared or private devices. */ }
  }, [current])

  const products = history.filter(id => id !== current)
    .flatMap(id => snapshot.products.filter(product => product.id === id && product.active)).slice(0, 4)
  if (!products.length) return null
  return <section className={current ? 'stack details-section' : 'section-width home-shelf'}>
    <div className="shelf-heading"><h2>Đã xem gần đây</h2></div>
    <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div>
  </section>
}
