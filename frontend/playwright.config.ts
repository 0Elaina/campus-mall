import { defineConfig, devices } from '@playwright/test'
import { E2E_PORTS, E2E_URLS } from './e2e/constants'
import { E2E_RUNTIME_DIR } from './e2e/global-teardown'

export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node ./e2e/start-backend.mjs',
      url: `${E2E_URLS.backend}/api/v1/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: {
        E2E_RUNTIME_DIR,
        E2E_BACKEND_PORT: String(E2E_PORTS.backend),
        E2E_WEB_PORT: String(E2E_PORTS.web),
        E2E_ADMIN_PORT: String(E2E_PORTS.admin),
      },
    },
    {
      command: `pnpm --filter web exec vite --host 127.0.0.1 --port ${E2E_PORTS.web} --strictPort`,
      url: E2E_URLS.web,
      timeout: 60_000,
      reuseExistingServer: false,
      env: {
        VITE_API_TARGET: E2E_URLS.backend,
      },
    },
    {
      command: `pnpm --filter admin exec vite --host 127.0.0.1 --port ${E2E_PORTS.admin} --strictPort`,
      url: E2E_URLS.admin,
      timeout: 60_000,
      reuseExistingServer: false,
      env: {
        VITE_API_TARGET: E2E_URLS.backend,
      },
    },
  ],
})
