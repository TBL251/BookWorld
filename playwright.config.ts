import { defineConfig } from '@playwright/test'

const url = 'http://localhost:4173'

/** Runs against the production build: `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: 4,
  use: {
    baseURL: url,
    // `BROWSER=webkit` (the engine of Safari) or `firefox`, see .github/workflows/browsers.yml.
    browserName: (process.env.BROWSER || 'chromium') as 'chromium' | 'firefox' | 'webkit',
    // CI downloads Chromium; a developer machine uses the installed Chrome.
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1280, height: 800 },
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: { command: 'npm run preview -- --strictPort', url, reuseExistingServer: !process.env.CI },
})
