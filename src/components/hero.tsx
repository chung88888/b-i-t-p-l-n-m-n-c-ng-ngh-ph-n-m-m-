'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowDown, ArrowUpRight, Box } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Button } from './ui/button'

const Viewer = dynamic(() => import('@/components/three/Viewer'), {
  ssr: false,
  loading: () => <div className="hero-poster-fallback"><Image src="/images/hero.webp" fill preload alt="Mecha công nghiệp, ảnh minh họa" sizes="100vw" /></div>,
})

export function Hero({ productId }: { productId?: string }) {
  const reduceMotion = useReducedMotion()
  return <section className="hero" aria-labelledby="hero-heading">
    <div className="hero-viewer"><Viewer hero model="demo" poster="/images/hero.webp" /></div>
    <motion.div className="hero-copy section-width" initial={reduceMotion ? false : { y: 14 }} animate={{ y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.56, ease: [0.16, 1, 0.3, 1] }}>
      <h1 id="hero-heading">Lắp nên<br />huyền thoại<span>.</span></h1>
      <p>Từ kit đầu tiên đến tủ trưng bày của riêng bạn. Khám phá mô hình Gundam và dụng cụ lắp ráp.</p>
      <div className="button-row"><Button asChild><Link href={productId ? `/san-pham/${productId}` : '/san-pham'}>Khám phá mô hình <ArrowUpRight size={20} /></Link></Button><Button asChild className="hero-secondary" variant="outline"><Link href="/3d"><Box size={18} /> Xem 3D</Link></Button></div>
    </motion.div>
    <div className="hero-bottom section-width"><a href="#noi-bat"><ArrowDown size={18} /> Cuộn để khám phá</a><span>Mecha minh họa</span></div>
  </section>
}
