import type { SupabaseClient } from '@supabase/supabase-js'

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** Without both settings the site runs on browser storage and demo accounts, as in the unit and offline tests. */
export const isRemote = Boolean(url && key)

const LIMIT = 15_000
const running = new Set<AbortController>()

/** Nothing waits for ever: one request without an answer would hold back everything after it. */
const limited: typeof fetch = (input, init) => {
  const stop = new AbortController()
  running.add(stop)
  // Not AbortSignal.timeout: for its error the library asks up to three more times. Not AbortSignal.any: Safari 16 has none.
  setTimeout(() => {
    stop.abort()
    running.delete(stop)
  }, LIMIT)
  return fetch(input, { ...init, signal: stop.signal })
}

/** Gives up on everything that has not been answered yet. */
export function dropRequests() {
  for (const stop of running) stop.abort()
  running.clear()
}

let client: Promise<SupabaseClient> | undefined

/** Loaded on demand, so the first page does not wait for the library. */
export const getSupabase = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, key!, { auth: { flowType: 'pkce' }, global: { fetch: limited } }),
  ))

/** Whether the browser keeps the session under that name. */
export const isSession = (name: string) => /^sb-.+-auth-token$/.test(name)

/** Whether someone was signed in here last time, known before the library and the server have answered. */
export function wasSignedIn() {
  try {
    return Object.keys(localStorage).some(isSession)
  } catch {
    return false
  }
}

/**
 * Takes the session off this device without asking the server, which may be out of reach. The server keeps it until it
 * runs out, but nothing here can use it any more.
 */
export function forgetSession() {
  try {
    for (const name of Object.keys(localStorage)) if (isSession(name)) localStorage.removeItem(name)
  } catch {
    // The browser stores nothing, so there is nothing to forget.
  }
}
