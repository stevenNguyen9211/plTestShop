import { defineConfig, devices } from '@playwright/test'

// Mặc định chạy nhắm vào bản đã deploy (GitHub Pages) — repo test này độc
// lập hoàn toàn với repo dev (shop-sdd), không build/khởi động app.
// Đổi target bằng biến môi trường BASE_URL trong .env.local, ví dụ:
//   BASE_URL=http://localhost:5173  (khi muốn chạy nhắm vào dev server local)
const baseURL = process.env.BASE_URL ?? 'https://stevennguyen9211.github.io/ShopOnline/'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['html'], ['list']],
  timeout: 30_000,
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // Không có webServer: target luôn là URL đã chạy sẵn (deployed hoặc dev
  // server do bạn tự bật ở terminal khác), repo này không build/serve app.
})
