import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ForgeProvider } from '@/features/forge-provider'
import { snapshotForRequest } from '@/features/snapshot'
import { Header, Footer } from '@/components/site-shell'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Gundam Forge | Mô hình & phụ kiện Gunpla', template: '%s | Gundam Forge' },
  description: 'Khám phá mô hình Gundam, dụng cụ Gunpla và không gian sưu tầm của riêng bạn.',
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const snapshot = await snapshotForRequest()
  return <html lang="vi"><body>
    <a href="#main" className="skip-link">Đến nội dung chính</a>
    <ForgeProvider initial={snapshot}>
      <Header />
      <main id="main">{children}</main>
      <Footer />
    </ForgeProvider>
  </body></html>
}
