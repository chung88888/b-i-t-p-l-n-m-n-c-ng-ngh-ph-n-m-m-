'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Button } from './ui/button'

export function MagneticLink({ href, children, outline = false }: { href: string; children: ReactNode; outline?: boolean }) {
  return <Button asChild variant={outline ? 'outline' : 'primary'} className="magnetic-link">
    <Link href={href} onPointerMove={event => {
      if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const bounds = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.setProperty('--magnet-x', `${(event.clientX - bounds.left - bounds.width / 2) * .07}px`)
      event.currentTarget.style.setProperty('--magnet-y', `${(event.clientY - bounds.top - bounds.height / 2) * .14}px`)
    }} onPointerLeave={event => {
      event.currentTarget.style.removeProperty('--magnet-x')
      event.currentTarget.style.removeProperty('--magnet-y')
    }}><span>{children}</span></Link>
  </Button>
}
