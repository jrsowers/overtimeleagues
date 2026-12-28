import { defineConfig } from '@playwright/test'
/** A production build of the app against the local Supabase stand-in. Nothing here reaches the hosted project. */
const env = {
  NEXT_DIST_DIR: '.next-e2e',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54399',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'e2e-publishable',
  SUPABASE_SECRET_KEY: 'e2e-secret',
  CRON_SECRET: 'e2e-cron',
  // Blank on purpose, so a key in .env.local can never send real email from a test.
  RESEND_API_KEY: '',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3101',
  NEXT_PUBLIC_DEMO_URL: 'http://demo.localhost:3101',
}
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  timeout: 90_000,
  use: {
    actionTimeout: 8_000,
    navigationTimeout: 15_000,
    baseURL: env.NEXT_PUBLIC_APP_URL,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx tests/support/fake-supabase.ts',
      url: 'http://127.0.0.1:54399/__sql',
      reuseExistingServer: false,
      timeout: 30_000,
      ignoreHTTPSErrors: true,
    },
    {
      // Without -H, the server takes every visitor to be on localhost, and the demo's redirects loop.
      command: 'npx next build && npx next start -p 3101 -H 0.0.0.0',
      url: env.NEXT_PUBLIC_APP_URL,
      env,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
})
