import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const url = 'http://localhost:4173'

// These tests place orders. A build made with .env.local would place them in the real database.
const assets = 'dist/assets'
if (existsSync(assets) && readdirSync(assets).some((file) => /https:\/\/\w+\.supabase\.co/.test(readFileSync(`${assets}/${file}`, 'utf8')))) {
  throw new Error('dist/ is connected to the real database. Build it with VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY set to empty.')
}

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
