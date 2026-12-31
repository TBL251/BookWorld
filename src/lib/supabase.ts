import type { SupabaseClient } from '@supabase/supabase-js'

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** Without both settings the site runs on browser storage and demo accounts, as in the unit and offline tests. */
export const isRemote = Boolean(url && key)

let client: Promise<SupabaseClient> | undefined

/** Loaded on demand, so the first page does not wait for the library. */
export const getSupabase = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, key!, { auth: { flowType: 'pkce' } }),
  ))

/** Whether someone was signed in here last time, known before the library and the server have answered. */
export function wasSignedIn() {
  try {
    return Object.keys(localStorage).some((name) => /^sb-.+-auth-token$/.test(name))
  } catch {
    return false
  }
}
