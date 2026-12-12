import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5174',
    trace: 'on-first-retry',
  },
  // Edge and Chrome are the supported browsers; both are Chromium.
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // The tests start their own dev server on 5174, so they never use (or depend on) the one on
  // 5173 that the app is being worked in. A run reuses a 5174 server only if one is still up.
  webServer: {
    command: 'npm run dev -- --port 5174 --strictPort',
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI,
  },
})
