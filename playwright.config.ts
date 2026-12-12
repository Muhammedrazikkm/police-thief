import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:3105',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'node ./node_modules/next/dist/bin/next dev --port 3105',
    url: 'http://127.0.0.1:3105',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
