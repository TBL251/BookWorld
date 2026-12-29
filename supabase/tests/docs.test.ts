import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { sql } from './helpers'

const design = readFileSync('docs/do-an/02-thiet-ke.md', 'utf8')
const names = (query: string) => sql(query).split('\n').map((line) => line.trim()).sort()

test('the design document lists exactly the tables and columns of the database', () => {
  const written = [...design.matchAll(/^\*\*`(\w+)`\*\*:[^]*?\n\n\|[^]*?\n\n?(?=\*\*|#|Ngoài|\n)/gm)].flatMap(([section, table]) =>
    [...section.matchAll(/^\| `(\w+)` \|/gm)].map(([, column]) => `${table}.${column}`),
  )
  expect(written.sort()).toEqual(names("select table_name || '.' || column_name from information_schema.columns where table_schema = 'public'"))
})

test('the design document lists exactly the functions of the database', () => {
  const part = design.slice(design.indexOf('### 6.1.'), design.indexOf('### 6.3.'))
  const written = [...part.matchAll(/^\| `(\w+)` \|/gm)].map(([, name]) => name)
  expect(written.sort()).toEqual(
    names("select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and proname <> 'rls_auto_enable'"),
  )
})
