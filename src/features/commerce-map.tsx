'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Coordinates } from '@/types/forge'
import styles from './commerce.module.css'

const defaultView: L.LatLngTuple = [16.05, 108.22]

export default function CommerceMap({ point, onChange }: { point: Coordinates | null; onChange: (point: Coordinates) => void }) {
  const element = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const change = useRef(onChange)

  useEffect(() => { change.current = onChange }, [onChange])
  useEffect(() => {
    if (!element.current) return
    const map = L.map(element.current, { scrollWheelZoom: false }).setView(defaultView, 5)
    mapRef.current = map
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)
    map.on('click', ({ latlng }: L.LeafletMouseEvent) => change.current({ latitude: latlng.lat, longitude: latlng.lng }))
    const resize = new ResizeObserver(() => map.invalidateSize())
    resize.observe(element.current)
    return () => {
      resize.disconnect()
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!point) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    const position: L.LatLngTuple = [point.latitude, point.longitude]
    if (markerRef.current) markerRef.current.setLatLng(position)
    else {
      const marker = L.marker(position, {
        draggable: true, title: 'Điểm giao hàng', alt: 'Điểm giao hàng',
        icon: L.divIcon({ className: styles.mapPin, iconSize: [22, 22], iconAnchor: [11, 11] }),
      }).addTo(map)
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng()
        change.current({ latitude: lat, longitude: lng })
      })
      markerRef.current = marker
    }
    if (map.getZoom() < 14) map.setView(position, 15, { animate: false })
    else if (!map.getBounds().contains(position)) map.panTo(position, { animate: false })
  }, [point])

  return <div ref={element} className={styles.map} role="region" aria-label="Bản đồ điểm giao hàng" />
}
