// The media service on this machine, next to the local database. Usage: node supabase/dev/media.mjs [folder]
// Without a folder it serves a few paragraphs that all sound the same: enough for the tests, and for work on the player.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../..')
const mark = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 8)

/** The first fourteen paragraphs of a free and of a locked ebook, in one voice: two more than anyone may hear. */
export function makeSamples(folder) {
  const sound = join(root, 'supabase/tests/fixtures/voice.mp3')
  const sample = mark(readFileSync(sound))
  for (const ebook of ['thach-lam-ba-truyen-ngan', 'truyen-kieu']) {
    const [{ blocks }] = JSON.parse(readFileSync(join(root, `src/data/ebooks/${ebook}.json`), 'utf8'))
    mkdirSync(join(folder, 'audio', ebook, 'nu-bac'), { recursive: true })
    const voice = {}
    blocks.slice(0, 14).forEach((text, block) => {
      const file = `c0-b${block}-0-${sample}.mp3`
      copyFileSync(sound, join(folder, 'audio', ebook, 'nu-bac', file))
      voice[`c0-b${block}`] = { text: mark(text), parts: [{ file, seconds: 1.2 }] }
    })
    writeFileSync(join(folder, 'audio', ebook, 'manifest.json'), JSON.stringify({ voices: { 'nu-bac': voice } }))
  }
  return folder
}

if (import.meta.main) {
  const { createMedia } = await import('../../media/server.mjs')
  const { env } = await import('../tests/helpers.ts')
  const folder = process.argv[2] ?? makeSamples(mkdtempSync(join(tmpdir(), 'bookworld-media-')))
  createMedia({
    MEDIA_DIR: folder,
    SUPABASE_URL: env.VITE_SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY,
  }).listen(14330, () => console.log(`Media: http://localhost:14330, from ${folder}`))
}
