import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:14328'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.e2e.ts',
  workers: 2,
  timeout: 35000,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'chrome' : 'chromium'),
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1366, height: 768 },
  },
  webServer: {
    command: 'node dist/server.mjs --offline',
    url: baseURL + '/api/v1/status',
    env: { PORT: '14328', ECHO_DATA_DIR: '.tmp/e2e-' + process.pid },
    reuseExistingServer: false,
    timeout: 12000,
  },
})
