import 'dotenv/config'
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  use: {
    baseURL: 'http://localhost:3000',
    extraHTTPHeaders: { Origin: 'http://localhost:3000' }
  }
})

