import { defineConfig } from '@playwright/test'
import offline from './playwright.config'

/** The site connected to the local Supabase stand-in. Run `npm run supabase:dev` first; stop other previews. */
export default defineConfig({
  ...offline,
  testDir: 'supabase/e2e',
  // A flash sale changes prices for everyone, so its tests run when all the others are done.
  projects: [
    { name: 'shop', testIgnore: /flash-sales/ },
    { name: 'flash sale', testMatch: /flash-sales/, dependencies: ['shop'] },
  ],
  webServer: [
    {
      command: 'npx vite build --mode supabase --outDir dist-supabase && npx vite preview --outDir dist-supabase --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    { command: 'node supabase/dev/media.mjs', url: 'http://localhost:14330/healthz', reuseExistingServer: false },
  ],
})
