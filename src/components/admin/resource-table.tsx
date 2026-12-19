'use client'

import { ChevronLeft, ChevronRight, Download, Pencil, Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import type { CatalogOptions, Resource, Row, RowAction } from '@/services/admin-portal/resources'
import { Editor } from './editor'
import styles from './portal.module.css'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const editorLabels: Record<string, string> = {
  adjustStock: 'Điều chỉnh', flashSale: 'Lên lịch', model: 'Sửa tệp',
  product: 'Sửa', category: 'Sửa', brand: 'Sửa', coupon: 'Sửa', article: 'Sửa', banner: 'Sửa',
}

export function ResourceTable({ section, resource, q, filter, page, pageSize, options }: {
  section: string; resource: Resource; q: string; filter: string; page: number; pageSize: number; options?: CatalogOptions
}) {
  const router = useRouter()
  const [chosen, select] = useState<string[]>([])
  const [editing, edit] = useState<Record<string, unknown> | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ error: boolean; text: string }>()
  const pageCount = Math.max(1, Math.ceil(resource.count / pageSize))
  const currentIds = resource.rows.map(row => row.id)
  const allSelected = currentIds.length > 0 && currentIds.every(id => chosen.includes(id))
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (filter) params.set('filter', filter)
  const route = section === 'flash-sales' ? '/admin/promotions' : `/admin/${section}`
  if (section === 'flash-sales') params.set('tab', 'flash')
  function pageHref(number: number) {
    const query = new URLSearchParams(params)
    query.set('page', String(number))
    return `${route}?${query}`
  }
  function exportHref(format: string) {
    const query = new URLSearchParams(params)
    query.set('format', format)
    if (chosen.length) query.set('ids', chosen.join(','))
    return `/api/admin/resources/${section}/export?${query}`
  }
  async function save(payload: Record<string, unknown>): Promise<string | null> {
    setBusy(true)
    setNotice(undefined)
    try {
      const endpoint = payload.action === 'flashSale' ? '/api/forge' : '/api/admin/mutations'
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Không thể lưu thay đổi.')
      router.refresh()
      setNotice({ error: false, text: 'Đã lưu thay đổi.' })
      return null
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Không thể lưu thay đổi.'
      setNotice({ error: true, text })
      return text
    } finally {
      setBusy(false)
    }
  }
  function act(action: RowAction) {
    if (action.confirm && !window.confirm(action.confirm)) return
    void save(action.payload)
  }
  function details(row: Row): ReactNode {
    if (!row.details?.length && !row.photo) return null
    return <details className={styles.details}><summary>Chi tiết</summary>
      {row.details?.map(group => <div key={group.label}><strong>{group.label}</strong>
        {group.values.length ? <ul>{group.values.map((line, index) => <li key={index}>{line}</li>)}</ul> : <p>Chưa có dữ liệu.</p>}
      </div>)}
      {row.photo && <a href={row.photo} target="_blank" rel="noreferrer">Mở ảnh đánh giá</a>}
    </details>
  }
  return <section className={styles.card} aria-label="Danh sách quản trị">
    <div className={styles.toolbar}>
      <form action={route} className={styles.filters} role="search">
        {section === 'flash-sales' && <input type="hidden" name="tab" value="flash" />}
        <label className={styles.search}><Search size={17} /><input name="q" type="search" aria-label="Tìm trong danh sách" defaultValue={q} maxLength={160} placeholder="Tìm trong danh sách" /></label>
        {resource.filters && <select name="filter" aria-label="Bộ lọc trạng thái" defaultValue={filter}>
          <option value="">Tất cả trạng thái</option>{resource.filters.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>}
        <button type="submit" className={styles.button}>Lọc</button>
      </form>
      <div className={styles.controls}>
        <details className={styles.exportMenu}><summary className={styles.button}><Download size={16} />{chosen.length ? `Xuất ${chosen.length} mục` : 'Xuất dữ liệu'}</summary>
          <div><a href={exportHref('csv')}>CSV</a><a href={exportHref('xlsx')}>Excel</a></div>
        </details>
        {resource.create && <button type="button" className={styles.primary} onClick={() => edit({})}><Plus size={16} />Thêm mới</button>}
      </div>
    </div>
    {notice && !editing && <p className={notice.error ? styles.error : styles.notice} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
    <div className={styles.tableFrame} tabIndex={0} role="region" aria-label="Bảng dữ liệu">
      <table className={styles.table}><thead><tr>
        <th scope="col"><input type="checkbox" aria-label="Chọn cả trang" checked={allSelected} disabled={!currentIds.length}
          onChange={() => select(allSelected ? chosen.filter(id => !currentIds.includes(id)) : [...new Set([...chosen, ...currentIds])])} /></th>
        {resource.columns.map(column => <th key={column} scope="col">{column}</th>)}
        <th scope="col">Thao tác</th>
      </tr></thead><tbody>
        {resource.rows.map(row => <tr key={row.id}>
          <td><input type="checkbox" aria-label={`Chọn ${row.cells[0]}`} checked={chosen.includes(row.id)}
            onChange={() => select(chosen.includes(row.id) ? chosen.filter(id => id !== row.id) : [...chosen, row.id])} /></td>
          {row.cells.map((value, index) => {
            const formatted = typeof value === 'number' && ['Giá bán', 'Giá vốn', 'Tổng tiền', 'Giá flash sale'].includes(resource.columns[index])
              ? currency.format(value) : value ?? '—'
            return index === 0 ? <th scope="row" key={index}>{formatted}{row.photo && <a href={row.photo} target="_blank" rel="noopener"> · Xem ảnh</a>}{details(row)}</th> : <td key={index}>{formatted}</td>
          })}
          <td><div className={styles.rowActions}>
            {row.edit && resource.editor && <button type="button" className={styles.button} disabled={busy} onClick={() => edit(row.edit!)}>
              <Pencil size={13} />{editorLabels[resource.editor]}</button>}
            {row.actions?.map(action => <button type="button" className={styles.button} key={action.label} disabled={busy} onClick={() => act(action)}>{action.label}</button>)}
          </div></td>
        </tr>)}
      </tbody></table>
      {!resource.rows.length && <div className={styles.empty}>Không có dữ liệu phù hợp.</div>}
    </div>
    <footer className={styles.tableFooter}>
      <p>{resource.count.toLocaleString('vi-VN')} kết quả · Trang {page}/{pageCount}</p>
      <nav aria-label="Phân trang" className={styles.controls}>
        {page > 1 && <Link className={styles.button} href={pageHref(Math.min(page - 1, pageCount))}><ChevronLeft size={16} />Trang trước</Link>}
        {page < pageCount && <Link className={styles.button} href={pageHref(page + 1)}>Trang sau<ChevronRight size={16} /></Link>}
      </nav>
    </footer>
    {editing && resource.editor && <Editor row={editing} action={resource.editor} options={options} busy={busy} close={() => edit(null)} save={save} />}
  </section>
}
