'use client'

import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { MagneticLink } from './magnetic-link'

export function StudioFeature() {
  const target = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-4%', '4%'])
  return <section ref={target} className="studio-feature">
    <div className="studio-visual">
      <motion.div style={reduced ? undefined : { y }}><Image src="/images/studio-workbench.webp" alt="Cận cảnh giáp của mecha dưới ánh sáng đỏ" fill sizes="(max-width: 700px) 100vw, 65vw" /></motion.div>
      <span>Ảnh minh họa</span>
    </div>
    <div className="studio-copy">
      <h2>Xưởng 3D</h2>
      <p>Xoay, phóng to và xem cấu tạo của Kurogane-07, mẫu mecha nguyên bản của Gundam Forge.</p>
      <div><MagneticLink href="/3d" outline>Vào xưởng 3D <ArrowUpRight size={18} /></MagneticLink></div>
    </div>
  </section>
}
