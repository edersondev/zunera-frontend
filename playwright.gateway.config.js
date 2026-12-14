import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  testMatch: /authentication-(local-access|external-access|security-accessibility)\.spec\.js/,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: 'http://localhost:8001',
    headless: true,
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
  },
})
