import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  timeout: 60000,
  use: { baseURL: 'http://127.0.0.1:4195', channel: 'chrome', headless: true },
})
