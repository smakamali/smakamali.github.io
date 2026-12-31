import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  timeout: 20_000,
  expect: { timeout: 3_000 },
  reporter: 'line',
  use: { actionTimeout: 4_000, baseURL: 'http://localhost:4321', ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } },
  webServer: { command: 'npm run preview -- --port 4321 --ignore-lock', url: 'http://localhost:4321', reuseExistingServer: true },
});
