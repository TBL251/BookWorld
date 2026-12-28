// Starts a fresh local Supabase stand-in and applies the migrations. Usage: npm run supabase:dev
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const compose = (args, options = {}) =>
  execFileSync('docker', ['compose', '-f', 'supabase/dev/docker-compose.yml', ...args], {
    cwd: root,
    stdio: ['pipe', 'pipe', 'inherit'],
    ...options,
  })

compose(['down', '--volumes'])
compose(['up', '-d'])

const url = 'http://localhost:54321'
for (let tries = 0; ; tries++) {
  const ready = await fetch(`${url}/auth/v1/health`).then((response) => response.ok, () => false)
  if (ready) break
  if (tries > 60) throw new Error('The sign-in service did not start. Try: docker compose -f supabase/dev/docker-compose.yml logs auth')
  await new Promise((resolve) => setTimeout(resolve, 1000))
}

const run = (sql) =>
  compose(['exec', '-T', 'db', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-1', '-o', '/dev/null', '-f', '-'], {
    input: sql,
  })
const migrations = new URL('supabase/migrations/', root)
const fixtures = new URL('supabase/tests/fixtures/', root)
for (const file of readdirSync(migrations).sort()) {
  run(readFileSync(new URL(file, migrations), 'utf8'))
  // Rows that later migrations must handle, as on the real project.
  const fixture = new URL(`after_${file.slice(0, 3)}.sql`, fixtures)
  if (existsSync(fixture)) run(readFileSync(fixture, 'utf8'))
}
run("notify pgrst, 'reload schema'")

const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ role: 'anon', iss: 'supabase', exp: 4102444800 })}`
const signature = createHmac('sha256', 'super-secret-jwt-token-with-at-least-32-characters-long').update(body).digest('base64url')
// `vite build --mode supabase` and the tests read this file. It is ignored by git.
writeFileSync(new URL('.env.supabase', root), `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${body}.${signature}\n`)
console.log(`Ready: ${url}, inbox http://localhost:54324`)
