'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ArrowRight, Check, Trash2 } from 'lucide-react'
import type { Entry, Product } from '@/types/forge'
import { Button } from '@/components/ui/button'
import { Price, ProductCard, ProductImage } from '@/components/product-card'
import { money } from '@/lib/utils'
import { useGuest } from '@/store/guest'
import { useForge } from './forge-provider'
import { mutate } from './api'
import { specs, specValue } from './product-detail'

export function Comparison() {
  const { snapshot, ready } = useForge()
  const compare = useGuest(state => state.compare)
  const toggle = useGuest(state => state.toggleCompare)
  const products = snapshot.products.filter(product => product.active)
  const selected = compare.flatMap(id => { const product = products.find(item => item.id === id); return product ? [product] : [] })
  return <div className="page-shell stack"><div className="page-heading"><h1>So sánh mô hình</h1><p>Chọn từ 2 đến 3 sản phẩm để đối chiếu giá và thông số.</p></div>
    <div className="panel stack"><label>Thêm sản phẩm<select aria-label="Thêm sản phẩm" disabled={!ready || compare.length >= 3} value="" onChange={event => { if (event.target.value) toggle(event.target.value) }}><option value="">{compare.length >= 3 ? 'Đã chọn 3 sản phẩm' : 'Chọn sản phẩm'}</option>{products.filter(product => !compare.includes(product.id)).map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>{compare.some(id => !products.some(product => product.id === id)) && <Button variant="outline" onClick={() => compare.filter(id => !products.some(product => product.id === id)).forEach(toggle)}>Bỏ sản phẩm không còn bán</Button>}
    {selected.length === 0 && <p>Chưa chọn sản phẩm.</p>}{selected.length === 1 && <p>Chọn thêm một sản phẩm để so sánh.</p>}</div>
    {selected.length > 0 && <div className="table-scroll" tabIndex={0} role="region" aria-label="Bảng so sánh sản phẩm"><table className="compare-table"><thead><tr><th scope="col">Sản phẩm</th>{selected.map(product => <th scope="col" key={product.id}><div className="stack"><Link href={`/san-pham/${product.id}`}><span className="product-image"><ProductImage src={product.images[0]} alt={`Ảnh minh họa ${product.name}`} sizes="250px" /></span>{product.name}</Link><Button variant="outline" size="small" onClick={() => toggle(product.id)}>Bỏ chọn</Button></div></th>)}</tr></thead><tbody>
      <tr><th scope="row">Giá</th>{selected.map(product => <td key={product.id}><Price product={product} /></td>)}</tr>
      {specs.map(([key, label]) => <tr key={key}><th scope="row">{label}</th>{selected.map(product => <td key={product.id}>{specValue(product, key)}</td>)}</tr>)}
      <tr><th scope="row">Đánh giá</th>{selected.map(product => <td key={product.id}>{product.rating ? `${product.rating}/5` : 'Chưa có'}</td>)}</tr><tr><th scope="row">Tình trạng</th>{selected.map(product => <td key={product.id}>{product.preorder ? 'Đặt trước' : product.stock ? 'Còn hàng' : 'Hết hàng'}</td>)}</tr>
    </tbody></table></div>}
  </div>
}

const hangarStatuses: Entry['status'][] = ['Đã sở hữu', 'Đang lắp ráp', 'Đã hoàn thành']

export function Hangar() {
  const { snapshot, refresh, notify } = useForge()
  const [editing, setEditing] = useState<Entry | 'new' | null>(null)
  const [selected, setSelected] = useState('')
  const [status, setStatus] = useState<Entry['status']>('Đã sở hữu')
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const total = snapshot.collection.reduce((value, entry) => value + entry.price, 0)
  const average = Math.round(snapshot.collection.reduce((value, entry) => value + entry.progress, 0) / Math.max(1, snapshot.collection.length))
  const available = snapshot.products.filter(product => product.active && !snapshot.collection.some(entry => entry.productId === product.id))

  function edit(entry: Entry | 'new') {
    setEditing(entry)
    setSelected(entry === 'new' ? '' : entry.productId)
    setStatus(entry === 'new' ? 'Đã sở hữu' : entry.status)
    setProgress(entry === 'new' ? 0 : entry.progress)
    setError('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    await execute(async () => {
      await mutate('collection', { data: { productId: selected, status, progress, note: String(data.get('note') ?? ''), price: Number(data.get('price')) } })
      setEditing(null)
      notify('Đã lưu mô hình vào hangar.')
    })
  }

  async function execute(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try { await action(); await refresh() }
    catch (error) { setError((error as Error).message) }
    finally { setBusy(false) }
  }

  return <div className="page-shell stack"><div className="page-heading"><h1>Hangar của tôi</h1><p>Theo dõi mô hình đã sở hữu, tiến độ lắp ráp và tổng giá trị bộ sưu tập.</p></div>
    {!snapshot.user ? <div className="empty-state"><h2>Đăng nhập để mở hangar</h2><Button asChild><Link href="/tai-khoan">Đăng nhập</Link></Button></div> : <>
      <dl className="metric-grid"><div><dt>Mô hình</dt><dd>{snapshot.collection.length}</dd></div><div><dt>Tiến độ trung bình</dt><dd>{average}%</dd></div><div><dt>Tổng giá trị đã nhập</dt><dd>{money(total)}</dd></div></dl>
      <div><Button disabled={busy || !available.length} onClick={() => edit('new')}>Thêm mô hình</Button></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {editing && <form className="panel stack" onSubmit={save} key={editing === 'new' ? 'new' : editing.productId}>
        <h2>{editing === 'new' ? 'Thêm mô hình' : 'Cập nhật mô hình'}</h2><div className="form-grid">
          {editing === 'new' && <label>Mô hình<select aria-label="Mô hình" value={selected} required onChange={event => setSelected(event.target.value)}><option value="">Chọn mô hình</option>{available.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>}
          <label>Trạng thái<select aria-label="Trạng thái" value={status} onChange={event => { const value = event.target.value as Entry['status']; setStatus(value); if (value !== 'Đang lắp ráp') setProgress(value === 'Đã hoàn thành' ? 100 : 0) }}>{hangarStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
          <label>Tiến độ (%)<input type="number" min="0" max="100" required value={progress} onChange={event => setProgress(Number(event.target.value))} /></label>
          <label>Giá đã mua (₫)<input key={selected} type="number" name="price" min="0" required defaultValue={editing === 'new' ? available.find(product => product.id === selected)?.price ?? 0 : editing.price} /></label>
        </div><label>Ghi chú<textarea name="note" rows={3} defaultValue={editing === 'new' ? '' : editing.note} /></label><div className="button-row"><Button type="submit" disabled={busy}>Lưu mô hình</Button><Button variant="ghost" disabled={busy} onClick={() => setEditing(null)}>Hủy</Button></div>
      </form>}
      {!snapshot.collection.length && !editing && <p>Bạn chưa thêm mô hình vào hangar.</p>}
      <div className="hangar-grid">{snapshot.collection.map(entry => { const product = snapshot.products.find(item => item.id === entry.productId); return <article className="panel stack" key={entry.productId}><div className="product-image"><ProductImage src={product?.images[0]} alt={product ? `Ảnh minh họa ${product.name}` : ''} /></div><h2>{product ? <Link href={`/san-pham/${product.id}`}>{product.name}</Link> : 'Mô hình đã ngừng bán'}</h2><span className="badge">{entry.status}</span><p>{money(entry.price)}</p><label>Tiến độ lắp ráp ({entry.progress}%)<progress max="100" value={entry.progress} /></label>{entry.note && <p>{entry.note}</p>}<div className="button-row"><Button variant="outline" disabled={busy} onClick={() => edit(entry)}>Chỉnh sửa</Button><Button variant="ghost" size="icon" aria-label="Xóa khỏi hangar" disabled={busy} onClick={() => void execute(async () => { await mutate('removeCollection', { productId: entry.productId }); if (editing !== 'new' && editing?.productId === entry.productId) setEditing(null); notify('Đã xóa khỏi hangar.') })}><Trash2 size={17} /></Button></div></article> })}</div>
    </>}
  </div>
}

const questions = [
  { label: 'Bạn đã lắp Gunpla bao giờ chưa?', choices: ['Chưa từng', 'Đã lắp vài mô hình', 'Lắp thường xuyên'] },
  { label: 'Bạn muốn chi khoảng bao nhiêu?', choices: ['Đến 500.000 ₫', 'Đến 1.000.000 ₫', 'Đến 2.000.000 ₫', 'Không giới hạn'] },
  { label: 'Bạn thích mô hình cỡ nào?', choices: ['Nhỏ, gọn', 'Cỡ trung', 'Lớn để trưng bày', 'Cỡ nào cũng được'] },
  { label: 'Bạn ưu tiên điều gì khi lắp?', choices: ['Dễ lắp', 'Cân bằng độ khó và chi tiết', 'Nhiều chi tiết'] },
  { label: 'Bạn có muốn ưu tiên series nào không?', choices: [] },
]

function recommend(product: Product, answers: string[]) {
  const [experience, budget, size, priority, series] = answers
  const cap = [500000, 1000000, 2000000, Infinity][Number(budget)]
  const target = [1, 3, 5][Number(experience)]
  const fitSize = size === '3' || Boolean(product.height && (size === '0' ? product.height <= 14 : size === '1' ? product.height > 14 && product.height <= 21 : product.height > 21))
  const inBudget = product.price <= cap
  const scores = [
    { points: Math.max(0, 4 - Math.abs(product.difficulty - target) * 2), reason: 'Độ khó phù hợp kinh nghiệm' },
    { points: inBudget ? (Number.isFinite(cap) ? 5 : 0) : -6, reason: 'Trong ngân sách' },
    { points: fitSize && size !== '3' ? 3 : 0, reason: 'Kích thước phù hợp' },
    { points: priority === '0' ? 5 - product.difficulty : priority === '1' ? Math.max(0, 4 - Math.abs(product.detail - 3) - Math.abs(product.difficulty - 3)) : product.detail, reason: priority === '0' ? 'Dễ lắp' : priority === '1' ? 'Cân bằng độ khó và chi tiết' : 'Độ chi tiết cao' },
    { points: series !== '*' && product.series === series ? 6 : 0, reason: 'Đúng series yêu thích' },
  ]
  return { product, score: scores.reduce((sum, item) => sum + item.points, 0), reasons: scores.filter(item => item.points >= 3).map(item => item.reason), inBudget }
}

export function Recommendation() {
  const { snapshot } = useForge()
  const [answers, setAnswers] = useState<string[]>([])
  const products = snapshot.products.filter(product => product.active && product.category === 'Mô hình')
  const series = [...new Set(products.map(product => product.series).filter(Boolean))]
  const question = questions[answers.length]
  const results = question ? [] : products.map(product => recommend(product, answers)).sort((a, b) => b.score - a.score || a.product.price - b.product.price).slice(0, 4)
  return <div className="page-shell stack"><div className="page-heading"><h1>Tìm mô hình phù hợp</h1><p>Chọn theo sở thích và thời gian bạn muốn dành cho việc lắp ráp.</p></div>
    {question ? <section className="panel stack quiz"><div className="split"><span>Câu {answers.length + 1}/5</span><progress aria-label="Tiến độ trả lời" max={5} value={answers.length} /></div><h2>{question.label}</h2><div className="stack">{(answers.length === 4 ? ['Không ưu tiên series', ...series] : question.choices).map((choice, index) => <Button variant="outline" key={choice} onClick={() => setAnswers([...answers, answers.length === 4 ? (index === 0 ? '*' : choice) : String(index)])}>{choice} <ArrowRight size={16} /></Button>)}</div><div>{answers.length > 0 && <Button variant="ghost" onClick={() => setAnswers(answers.slice(0, -1))}>Quay lại</Button>}</div></section> : <section className="stack"><h2>Kết quả gợi ý</h2>{!results.length && <p>Danh mục chưa có mô hình.</p>}<div className="product-grid">{results.map(result => <div className="stack" key={result.product.id}><ProductCard product={result.product} /><p>Điểm phù hợp <strong>{result.score}</strong></p><ul className="reasons">{result.reasons.map(reason => <li key={reason}><Check size={16} />{reason}</li>)}{!result.inBudget && <li>Vượt ngân sách đã chọn</li>}</ul></div>)}</div><div><Button variant="outline" onClick={() => setAnswers([])}>Làm lại</Button></div></section>}
  </div>
}
