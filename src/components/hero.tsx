'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowDown, ArrowRight, Box } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { MagneticLink } from './magnetic-link'

const Viewer = dynamic(() => import('@/components/three/Viewer'), {
  ssr: false,
  loading: () => <div className="hero-poster-fallback"><Image src="/images/hero.webp" fill preload alt="Mecha công nghiệp, ảnh minh họa" sizes="100vw" /></div>,
})

export function Hero({ productId }: { productId?: string }) {
  const reduceMotion = useReducedMotion()
  return <section className="forge-hero" aria-labelledby="hero-heading">
    <div className="forge-hero-stage"><Viewer hero model="demo" poster="/images/hero.webp" /></div>
    <motion.div className="forge-hero-copy" initial={reduceMotion ? false : { y: 18 }} animate={{ y: 0 }} transition={{ duration: .65, ease: [.16, 1, .3, 1] }}>
      <h1 id="hero-heading">Lắp nên<br />huyền thoại<span>.</span></h1>
      <p>Mô hình Gundam và dụng cụ Gunpla, từ nhát cắt đầu tiên đến bộ sưu tập của riêng bạn.</p>
      <div className="button-row">
        <MagneticLink href={productId ? `/san-pham/${productId}` : '/san-pham'}>Khám phá mô hình <ArrowRight size={19} /></MagneticLink>
        <MagneticLink href="/3d" outline><Box size={18} /> Xem 3D</MagneticLink>
      </div>
    </motion.div>
    <div className="forge-hero-foot">
      <a href="#noi-bat"><ArrowDown size={16} /> Mô hình nổi bật</a>
      <span>Ảnh minh họa</span>
    </div>
  </section>
}
