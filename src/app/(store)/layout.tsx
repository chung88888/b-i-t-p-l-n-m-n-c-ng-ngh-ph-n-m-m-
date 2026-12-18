import type { ReactNode } from 'react'
import { ForgeProvider } from '@/features/forge-provider'
import { snapshotForRequest } from '@/features/snapshot'
import { Header, Footer } from '@/components/site-shell'
export default async function StoreLayout({ children }: { children: ReactNode }) {
  const snapshot = await snapshotForRequest()
  return <div className="forge-store">
    <a href="#main" className="skip-link">Đến nội dung chính</a>
    <ForgeProvider initial={snapshot}>
      <Header />
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer />
    </ForgeProvider>
  </div>
}
