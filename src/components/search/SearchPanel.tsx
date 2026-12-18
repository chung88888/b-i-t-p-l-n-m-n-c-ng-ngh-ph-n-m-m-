'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowRight, Search, X } from 'lucide-react'
import { mutate } from '@/features/api'
import { money } from '@/lib/utils'
import type { SearchResponse } from '@/lib/search'
import styles from './SearchPanel.module.css'

const storageKey = 'forge-search-history'
const historyEvent = 'forge-search-history-change'
const empty: SearchResponse = { products: [], categories: [], popular: [] }

function historySnapshot() {
  try { return localStorage.getItem(storageKey) ?? '[]' } catch { return '[]' }
}

function subscribeHistory(callback: () => void) {
  window.addEventListener(historyEvent, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(historyEvent, callback)
    window.removeEventListener('storage', callback)
  }
}

function readHistory(value: string): string[] {
  try {
    const history: unknown = JSON.parse(value)
    return Array.isArray(history) ? history.filter((value): value is string => typeof value === 'string' && value.length <= 100).slice(0, 6) : []
  } catch { return [] }
}

function writeHistory(history: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(history))
    window.dispatchEvent(new Event(historyEvent))
  } catch { /* Storage may be unavailable. */ }
}

export default function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const history = readHistory(useSyncExternalStore(subscribeHistory, historySnapshot, () => '[]'))
  const [response, setResponse] = useState<{ query: string; data: SearchResponse; error?: boolean }>()
  const term = query.trim()
  const result = response?.query === term ? response : undefined
  const { products, categories, popular } = result?.data ?? empty

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => {
    if (term.length === 1) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        if (!response.ok) throw new Error('search failed')
        const data: SearchResponse = await response.json()
        if (!controller.signal.aborted) setResponse({ query: term, data })
      } catch {
        if (!controller.signal.aborted) setResponse({ query: term, data: empty, error: true })
      }
    }, term ? 220 : 0)
    return () => { clearTimeout(timeout); controller.abort() }
  }, [term])

  function go(value: string, href = `/san-pham?q=${encodeURIComponent(value)}`) {
    if (value) {
      writeHistory([value, ...readHistory(historySnapshot()).filter(old => old.toLowerCase() !== value.toLowerCase())].slice(0, 6))
      void mutate('trackSearch', { query: value }).catch(() => undefined)
    }
    onClose()
    router.push(href)
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && products.length) {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? (active + 1) % products.length : active <= 0 ? products.length - 1 : active - 1
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const product = products[active]
      if (product) go(term, `/san-pham/${encodeURIComponent(product.id)}`)
      else if (term) go(term)
    }
  }

  return <div className={styles.panel}>
    <form className={styles.form} role="search" onSubmit={event => { event.preventDefault(); if (term) go(term) }}>
      <label className={styles.input}><Search aria-hidden size={20} />
        <input ref={inputRef} role="combobox" aria-label="Tìm kiếm sản phẩm" autoComplete="off"
          aria-expanded={products.length > 0} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={products[active] ? `${listId}-${active}` : undefined}
          maxLength={100} value={query} placeholder="Tìm theo tên, SKU, grade…"
          onChange={event => { setQuery(event.target.value); setActive(-1) }} onKeyDown={keyDown} />
      </label>
      {query && <button type="button" className={styles.icon} aria-label="Xóa từ khóa" onClick={() => { setQuery(''); setActive(-1); inputRef.current?.focus() }}><X size={16} /></button>}
      <button type="submit" className={styles.icon} disabled={!term} aria-label="Xem kết quả"><ArrowRight size={20} /></button>
    </form>
    {term.length === 1 && <p className={styles.status}>Nhập thêm một ký tự để xem gợi ý.</p>}
    {term.length > 1 && <p className={styles.status} role="status">
      {!result ? 'Đang tìm sản phẩm…' : result.error ? 'Không tải được gợi ý. Bạn vẫn có thể mở danh mục.' : products.length ? `${products.length} gợi ý sản phẩm` : 'Chưa tìm thấy sản phẩm phù hợp.'}
    </p>}
    <ul id={listId} role="listbox" aria-label="Sản phẩm gợi ý" className={styles.results} hidden={!products.length}>
      {products.map((product, index) => <li id={`${listId}-${index}`} key={product.id} role="option" aria-selected={active === index}
        onPointerMove={() => setActive(index)} onMouseDown={event => event.preventDefault()}
        onClick={() => go(term, `/san-pham/${encodeURIComponent(product.id)}`)}>
        {product.image ? <Image src={product.image} width={56} height={56} alt="" /> : <span className={styles.placeholder}><Search size={20} /></span>}
        <span className={styles.itemCopy}><strong>{product.name}</strong><small>{[product.grade, product.sku].filter(Boolean).join(' · ')}</small></span>
        <span className={styles.price}><strong>{money(product.price)}</strong><small>{product.stock ? `Còn ${product.stock}` : 'Hết hàng'}</small></span>
      </li>)}
    </ul>
    {!!categories.length && <section><h3>Danh mục liên quan</h3><div className={styles.chips}>{categories.map(value =>
      <button key={value} type="button" onClick={() => go(value, `/san-pham?category=${encodeURIComponent(value)}`)}>{value}</button>)}</div></section>}
    {!term && !!history.length && <section><div className={styles.heading}><h3>Tìm kiếm gần đây</h3>
      <button type="button" onClick={() => writeHistory([])}>Xóa lịch sử</button></div>
      <div className={styles.chips}>{history.map(value => <button type="button" key={value} onClick={() => go(value)}>{value}</button>)}</div></section>}
    {!term && !!popular.length && <section><h3>Tìm kiếm phổ biến</h3><div className={styles.chips}>
      {popular.map(value => <button type="button" key={value} onClick={() => go(value)}>{value}</button>)}</div></section>}
  </div>
}
