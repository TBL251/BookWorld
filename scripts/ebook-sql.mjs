// Writes the ebook texts as one SQL file. Usage: node scripts/ebook-sql.mjs > supabase/migrations/NNN_name.sql
// A file that has run on the real project is never changed: corrected texts go into a new one.
import { readFileSync } from 'node:fs'
import { ebooks } from '../src/data/ebooks.ts'

const rows = ebooks.map(({ id, requiredTier }) => {
  const text = JSON.stringify(JSON.parse(readFileSync(new URL(`../src/data/ebooks/${id}.json`, import.meta.url), 'utf8')))
  if (text.includes('$text$')) throw new Error(`${id} contains the quote mark of this file`)
  return `  ('${id}', '${requiredTier}', $text$${text}$text$)`
})
process.stdout.write(`-- Made by scripts/ebook-sql.mjs from src/data/ebooks. Can be run again.
insert into public.ebook_texts (ebook_id, required_tier, chapters) values
${rows.join(',\n')}
on conflict (ebook_id) do update set required_tier = excluded.required_tier, chapters = excluded.chapters;
`)
