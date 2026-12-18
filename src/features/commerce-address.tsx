'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Address, Coordinates } from '@/types/forge'
import { mutate } from './api'
import styles from './commerce.module.css'

const CommerceMap = dynamic(() => import('./commerce-map'), {
  ssr: false, loading: () => <p role="status">Đang tải bản đồ…</p>,
})

export type DeliveryAddress = Pick<Address, 'city' | 'ward' | 'address' | 'latitude' | 'longitude'>
type Place = Coordinates & { label: string; city: string; ward: string }
const initialLocation: DeliveryAddress = { city: '', address: '', ward: '', latitude: null, longitude: null }

export function addressLocation(value?: DeliveryAddress) {
  if (!value) return { ...initialLocation }
  return {
    city: value.city, ward: value.ward, address: value.address,
    latitude: value.latitude, longitude: value.longitude,
  }
}

export function AddressLocation({ value, onChange, geocoding, required = true }: {
  value: DeliveryAddress
  onChange: (value: DeliveryAddress) => void
  geocoding: boolean
  required?: boolean
}) {
  const [showMap, setShowMap] = useState(false)
  const [query, setQuery] = useState('')
  const [candidates, setCandidates] = useState<Place[]>([])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const point = value.latitude != null && value.longitude != null
    ? { latitude: value.latitude, longitude: value.longitude } : null

  function setPoint(point: Coordinates) {
    onChange({ ...value, ...point })
  }

  function choose(place: Place) {
    onChange({
      address: place.label.slice(0, 300), city: place.city.slice(0, 120) || value.city,
      ward: place.ward.slice(0, 120) || value.ward, latitude: place.latitude, longitude: place.longitude,
    })
    setCandidates([])
    setShowMap(true)
  }

  async function lookUp(reverse: boolean) {
    if (busy || (reverse ? !point : query.trim().length < 3)) return
    setBusy(true)
    setNotice('')
    setCandidates([])
    const input = reverse ? { kind: 'reverse', ...point } : { kind: 'search', query: query.trim() }
    try {
      const { results } = await mutate<{ results: Place[] }>('geocode', { input })
      if (results.length) setCandidates(results)
      else setNotice('Không tìm thấy địa chỉ. Bạn có thể tiếp tục nhập thủ công.')
    } catch (error) {
      setNotice((error as Error).message)
    } finally { setBusy(false) }
  }

  function locate() {
    if (!navigator.geolocation) { setNotice('Trình duyệt không hỗ trợ định vị.'); return }
    setBusy(true)
    setNotice('')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setPoint({ latitude: coords.latitude, longitude: coords.longitude })
      setShowMap(true)
      setBusy(false)
    }, () => {
      setNotice('Không lấy được vị trí. Bạn có thể chọn điểm trên bản đồ hoặc nhập thủ công.')
      setBusy(false)
    }, { timeout: 8000, enableHighAccuracy: false, maximumAge: 0 })
  }

  function edit(field: 'city' | 'ward' | 'address', text: string) {
    onChange({ ...value, [field]: text })
  }

  return <div className="stack">
    <div className="form-grid">
      <label>Tỉnh / thành phố<input name="city" value={value.city} maxLength={120} onChange={event => edit('city', event.target.value)} autoComplete="address-level1" required={required} /></label>
      <label>Phường / xã<input name="ward" value={value.ward ?? ''} maxLength={120} onChange={event => edit('ward', event.target.value)} autoComplete="address-level3" /></label>
    </div>
    <label>Địa chỉ giao hàng<input name="address" value={value.address} maxLength={300} onChange={event => edit('address', event.target.value)} autoComplete="street-address" required={required} /></label>
    <div className="button-row">
      <Button type="button" variant="outline" onClick={() => setShowMap(!showMap)} aria-expanded={showMap}>{showMap ? 'Ẩn bản đồ' : 'Chọn vị trí trên bản đồ'}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={locate}>Dùng vị trí của tôi</Button>
    </div>
    {showMap && <>
      <p>Chạm vào bản đồ hoặc kéo ghim để chọn điểm giao hàng.</p>
      <CommerceMap point={point} onChange={setPoint} />
      <a className="text-link" href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Báo lỗi dữ liệu bản đồ</a>
    </>}
    {point && <div className="button-row">
      <output aria-label="Tọa độ giao hàng">{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</output>
      <Button type="button" variant="ghost" onClick={() => onChange({ ...value, latitude: null, longitude: null })}>Bỏ ghim</Button>
      {geocoding && <Button type="button" variant="outline" disabled={busy} onClick={() => void lookUp(true)}>Tra địa chỉ từ ghim</Button>}
    </div>}
    {geocoding && <div className={styles.addressSearch}>
      <label>Tra cứu đường hoặc khu vực<input value={query} maxLength={160}
        placeholder="Ví dụ Nguyễn Huệ, TP. Hồ Chí Minh"
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void lookUp(false) } }} /></label>
      <Button type="button" variant="outline" disabled={busy || query.trim().length < 3} onClick={() => void lookUp(false)}>Tìm địa chỉ</Button>
    </div>}
    {geocoding && <p>Chỉ nhập tên đường hoặc khu vực khi tra cứu. Tìm kiếm và tra ghim gửi thông tin tới dịch vụ bản đồ.</p>}
    {busy && <p role="status">Đang tìm vị trí…</p>}
    {notice && <p role="status">{notice}</p>}
    {!!candidates.length && <ul className={styles.addressResults} aria-label="Địa chỉ gợi ý">{candidates.map(place =>
      <li key={`${place.latitude},${place.longitude}-${place.label}`}><Button type="button" variant="outline" onClick={() => choose(place)}>{place.label}</Button></li>)}</ul>}
  </div>
}
