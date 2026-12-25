import { defineConfig, devices } from '@playwright/test'

/**
 * These tests place real orders, so they start their own servers on their own
 * ports and only ever talk to a database on this machine. See README, "Run the tests".
 */
const DATABASE_URL = process.env.DATABASE_URL ?? ''
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL)) {
  throw new Error('Set DATABASE_URL to a throwaway database on localhost first. The tests place orders and must never run against the live one.')
}

const API = 'http://localhost:4010'
const APP = 'http://localhost:5175'

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: { baseURL: APP, trace: 'on-first-retry' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'npm start',
      cwd: '../backend',
      url: `${API}/health`,
      timeout: 60_000,
      env: {
        DATABASE_URL,
        DIRECT_URL: process.env.DIRECT_URL ?? DATABASE_URL,
        PORT: '4010',
        JWT_SECRET: 'e2e-only-secret',
        FRONTEND_URL: APP,
        // Card tests only run when a Stripe test key is given on purpose.
        STRIPE_SECRET_KEY: process.env.E2E_STRIPE_KEY ?? '',
        STRIPE_WEBHOOK_SECRET: '',
      },
    },
    {
      command: 'npx vite --port 5175 --strictPort',
      url: APP,
      timeout: 60_000,
      env: { VITE_GRAPHQL_URL: `${API}/graphql`, VITE_SOCKET_URL: API },
    },
  ],
})
