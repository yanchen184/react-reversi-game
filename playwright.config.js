import { defineConfig, devices } from '@playwright/test';

const outDir = process.env.E2E_BUILD_DIR ?? 'build';

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173/react-reversi-game/',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } } },
    { name: 'desktop-webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
    {
      name: 'mobile',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 375, height: 667 },
        deviceScaleFactor: 3,
      },
    },
    { name: 'mobile-webkit', use: { ...devices['iPhone SE'] } },
  ],
  webServer: {
    command: `npx vite preview --port 4173 --strictPort --outDir "${outDir}"`,
    url: 'http://localhost:4173/react-reversi-game/',
    reuseExistingServer: false,
  },
});
