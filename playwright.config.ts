import 'dotenv/config'
import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3100'
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(baseURL)) {
  throw new Error('Kiểm thử đăng nhập chỉ chạy trên máy chủ cục bộ')
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  use: {
    baseURL,
    extraHTTPHeaders: { Origin: baseURL }
  }
})

