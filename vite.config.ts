import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), tailwindcss()],
  // `node supabase/dev/media.mjs`; the preview uses it as well. Without it the site reads with the voice of the browser.
  server: { proxy: { '/api': 'http://localhost:14330' } },
  test: {
    include: ['src/**/*.test.ts'],
    // Without this, the tests would read empty stylesheets.
    css: { include: /\.phone\.css|Hero\.css|fonts\.css/ },
    // A developer's .env.local names the real database; tests stay away from it.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
})
