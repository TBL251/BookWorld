import { defineConfig } from 'vitest/config'

/** Tests the database rules through the real API. Run `npm run supabase:dev` first. */
export default defineConfig({ test: { include: ['supabase/tests/**/*.test.ts'], testTimeout: 15_000 } })
