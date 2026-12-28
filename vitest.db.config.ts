import { defineConfig } from 'vitest/config'

/** Tests the database rules through the real API. Run `npm run supabase:dev` first.
 * One file at a time, because they share the stock. */
export default defineConfig({ test: { include: ['supabase/tests/**/*.test.ts'], fileParallelism: false, testTimeout: 15_000 } })
