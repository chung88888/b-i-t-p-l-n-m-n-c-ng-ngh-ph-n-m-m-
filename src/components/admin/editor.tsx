'use client'

import { useEffect, useRef, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { CatalogOptions } from '@/services/admin-portal/resources'
import styles from './portal.module.css'

type Field = {
  key: string; label: string; type?: 'number' | 'text' | 'long' | 'check' | 'select' | 'datetime-local'
  required?: boolean; min?: number; max?: number; step?: string; nullable?: boolean
  options?: { value: string; label: string }[]; choices?: keyof CatalogOptions; placeholder?: string
}
const field = (key: string, label: string, props: Partial<Field> = {}): Field => ({ key, label, ...props })
const price = (key: string, label: string, nullable = false) => field(key, label, { type: 'number', min: 0, max: 2_147_483_647, nullable, required: !nullable })
const stock = (key: string, label: string) => field(key, label, { type: 'number', min: 0, max: 1_000_000, required: true })
const name = field('name', 'Tên', { required: true })
const editors: Record<string, { title: string; fields: Field[] }> = {
  product: { title: 'sản phẩm', fields: [
    field('name', 'Tên sản phẩm', { required: true }), field('sku', 'SKU', { required: true }),
    field('category', 'Danh mục', { type: 'select', choices: 'categories', required: true }),
    field('brand', 'Thương hiệu', { choices: 'brands', required: true }), field('grade', 'Grade', { choices: 'grades' }),
    field('series', 'Series', { choices: 'series' }), price('price', 'Giá bán (₫)'),
    price('oldPrice', 'Giá gốc hiển thị (₫)', true), price('costPrice', 'Giá vốn (₫)', true),
    stock('stock', 'Tồn kho ban đầu'), stock('lowStockThreshold', 'Cảnh báo khi tồn ≤'),
    field('active', 'Đang bán', { type: 'check' }), field('preorder', 'Cho phép đặt trước', { type: 'check' }),
    field('images', 'Đường dẫn ảnh, mỗi ảnh một dòng', { type: 'long', required: true, placeholder: '/images/01.webp' }),
    field('model', 'Tệp mô hình 3D', { nullable: true, placeholder: '/models/ten-mo-hinh.glb' }),
    field('scale', 'Tỷ lệ'), field('height', 'Chiều cao (cm)', { type: 'number', min: 0, max: 1_000, step: 'any' }),
    field('hours', 'Thời gian lắp'), field('difficulty', 'Độ khó', { type: 'number', min: 1, max: 5, required: true }),
    field('detail', 'Độ chi tiết', { type: 'number', min: 1, max: 5, required: true }),
    field('description', 'Mô tả', { type: 'long' }), field('accessories', 'Phụ kiện đi kèm', { type: 'long' }),
  ] },
  category: { title: 'danh mục', fields: [name] },
  brand: { title: 'thương hiệu', fields: [name] },
  adjustStock: { title: 'tồn kho', fields: [field('delta', 'Chênh lệch tồn kho (+ nhập / − xuất)', {
    type: 'number', min: -1_000_000, max: 1_000_000, required: true,
  })] },
  model: { title: 'mô hình 3D', fields: [field('path', 'Đường dẫn GLB', { nullable: true, placeholder: '/models/ten-mo-hinh.glb' })] },
  coupon: { title: 'mã giảm giá', fields: [
    field('code', 'Mã giảm giá', { required: true }), field('percent', 'Giảm giá (%)', { type: 'number', min: 1, max: 100, required: true }),
    field('active', 'Hoạt động', { type: 'check' }),
  ] },
  flashSale: { title: 'lịch flash sale', fields: [
    price('price', 'Giá flash sale (₫)'),
    field('startsAt', 'Bắt đầu (giờ Việt Nam)', { type: 'datetime-local', required: true }),
    field('endsAt', 'Kết thúc (giờ Việt Nam)', { type: 'datetime-local', required: true }),
  ] },
  article: { title: 'bài viết', fields: [
    field('title', 'Tiêu đề', { required: true }),
    field('type', 'Thể loại', { type: 'select', options: [{ value: 'guide', label: 'Hướng dẫn' }, { value: 'news', label: 'Tin tức' }] }),
    field('body', 'Nội dung', { type: 'long', required: true }),
  ] },
  banner: { title: 'banner', fields: [
    field('title', 'Tiêu đề', { required: true }), field('image', 'Đường dẫn ảnh', { required: true }),
    field('href', 'Liên kết nội bộ', { required: true }),
  ] },
}
const defaults: Record<string, string | number> = { difficulty: 1, detail: 1, height: 0, stock: 0, lowStockThreshold: 5 }
function valueOf(raw: FormData, entry: Field) {
  const value = String(raw.get(entry.key) ?? '').trim()
  if (entry.type === 'check') return raw.has(entry.key)
  if (entry.key === 'images') return value.split(/\r?\n/).map(path => path.trim()).filter(Boolean)
  if (entry.nullable && !value) return null
  if (entry.type === 'number') return Number(value)
  if (entry.type === 'datetime-local') return new Date(value + ':00+07:00').toISOString()
  return value
}
export function Editor({ action, row, options, busy, close, save }: {
  action: string; row: Record<string, unknown>; options?: CatalogOptions; busy: boolean
  close: () => void; save: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const config = editors[action]
  const existing = typeof row.id === 'string'
  const dialog = useRef<HTMLDialogElement>(null)
  const error = useRef<HTMLParagraphElement>(null)
  const fields = config.fields.filter(entry => action !== 'product' || !existing || entry.key !== 'stock')
  useEffect(() => { dialog.current?.showModal() }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const raw = new FormData(event.currentTarget)
    const data = Object.fromEntries(fields.map(entry => [entry.key, valueOf(raw, entry)]))
    if (existing) data.id = String(row.id)
    if (action === 'product' && existing) data.stock = Number(row.stock)
    const payload = action === 'model' || action === 'adjustStock' ? { action, ...data }
      : action === 'flashSale' ? {
        action, productId: row.id, sale: { price: data.price, startsAt: data.startsAt, endsAt: data.endsAt },
      } : { action, data }
    const failure = await save(payload)
    if (failure && error.current) {
      error.current.textContent = failure
      error.current.focus()
    }
    if (!failure) close()
  }

  const title = action === 'adjustStock' ? 'Điều chỉnh tồn kho'
    : action === 'flashSale' ? 'Lên lịch flash sale' : `${existing ? 'Sửa' : 'Thêm'} ${config.title}`
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="admin-editor-title"
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <form className={styles.editor} onSubmit={submit}>
      <header><div><h2 id="admin-editor-title">{title}</h2>
        {existing && (action === 'adjustStock' || action === 'model' || action === 'flashSale') && <p>{String(row.name)}</p>}</div>
        <button type="button" className={styles.iconButton} aria-label="Đóng" disabled={busy} onClick={close}><X size={20} /></button></header>
      <div className={styles.editorGrid}>{fields.map(entry => {
        const value = row[entry.key] ?? defaults[entry.key] ?? ''
        const choices = entry.options ?? (entry.choices && options?.[entry.choices].map(({ name }) => ({ value: name, label: name })))
        if (entry.type === 'check') return <label key={entry.key} className={styles.check}>
          <input name={entry.key} type="checkbox" defaultChecked={Boolean(row[entry.key] ?? entry.key === 'active')} />{entry.label}
        </label>
        return <label className={`${styles.field} ${entry.type === 'long' ? styles.fullField : ''}`} key={entry.key}>{entry.label}
          {entry.type === 'select' ? <select name={entry.key} required={entry.required} defaultValue={String(value || (entry.options ? choices?.[0]?.value : ''))}>
            {!entry.options && <option value="">Chọn {entry.label.toLowerCase()}</option>}
            {choices?.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
          </select> : entry.type === 'long' ? <textarea name={entry.key} required={entry.required} rows={entry.key === 'body' ? 7 : 3}
            defaultValue={Array.isArray(value) ? value.join('\n') : String(value)} placeholder={entry.placeholder} />
            : <><input name={entry.key} type={entry.type || 'text'} required={entry.required} min={entry.min} max={entry.max}
              step={entry.step} defaultValue={String(value)} placeholder={entry.placeholder} list={choices ? `choice-${entry.key}` : undefined} />
              {choices && <datalist id={`choice-${entry.key}`}>{choices.map(choice => <option key={choice.value} value={choice.value} />)}</datalist>}</>}
        </label>
      })}</div>
      <p className={styles.error} role="alert" tabIndex={-1} ref={error} />
      <footer><button className={styles.button} type="button" disabled={busy} onClick={close}>Hủy</button>
        <button className={styles.primary} type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button></footer>
    </form>
  </dialog>
}
