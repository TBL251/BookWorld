import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

export const env = Object.fromEntries(
  readFileSync('.env.supabase', 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
)

export const newClient = () =>
  createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } })

/** Runs SQL as the database owner, for setup the site itself is not allowed to do. */
export const sql = (query: string) =>
  execFileSync(
    'docker',
    // Not through compose, which adds a third of a second to every call.
    ['exec', 'bookworld-supabase-db-1', 'psql', '-U', 'postgres', '-tA', '-v', 'ON_ERROR_STOP=1', '-c', query],
    { encoding: 'utf8' },
  ).trim()

export const newEmail = () => `test-${crypto.randomUUID()}@example.com`

/** Reads the six-digit code from the newest message in the fake inbox. */
export async function readCode(email: string): Promise<string> {
  for (let tries = 0; tries < 40; tries++) {
    const search = await fetch(`http://localhost:14324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    const { messages } = (await search.json()) as { messages: { ID: string }[] }
    if (messages.length > 0) {
      const message = await fetch(`http://localhost:14324/api/v1/message/${messages[0].ID}`)
      const code = ((await message.json()) as { HTML: string }).HTML.match(/>(\d{6})</)?.[1]
      if (code) return code
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  throw new Error(`No code arrived for ${email}`)
}
