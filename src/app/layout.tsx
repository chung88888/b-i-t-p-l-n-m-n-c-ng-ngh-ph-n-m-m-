import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Gundam Forge | Mô hình & phụ kiện Gunpla', template: '%s | Gundam Forge' },
  description: 'Khám phá mô hình Gundam, dụng cụ Gunpla và không gian sưu tầm của riêng bạn.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="vi"><body>{children}</body></html>
}
