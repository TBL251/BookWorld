import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, test } from 'vitest'
// @ts-expect-error The service is plain JavaScript, run by Node in its own container.
import { createMedia } from '../../media/server.mjs'
// @ts-expect-error As above.
import { makeSamples } from '../dev/media.mjs'
import { env, newClient, sql } from './helpers'
import { buyTier, password, signUp, type Client } from './people'

const folder = mkdtempSync(join(tmpdir(), 'bookworld-media-'))
const servers: Server[] = []
const start = async (server: Server) => {
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
const settings = { MEDIA_DIR: folder, SUPABASE_URL: env.VITE_SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY }

let site: string
beforeAll(async () => {
  makeSamples(folder)
  site = await start(createMedia(settings))
})
afterAll(() => {
  for (const server of servers) server.close()
  rmSync(folder, { recursive: true })
})

const as = async (client: Client) => ({ Authorization: `Bearer ${(await client.auth.getSession()).data.session!.access_token}` })
const sound = (ebook: string, block: number) => `/api/audio/${ebook}/nu-bac/${readdirSync(join(folder, 'audio', ebook, 'nu-bac')).find((file) => file.startsWith(`c0-b${block}-`))}`
const get = async (path: string, headers: Record<string, string> = {}, from = site) => {
  const answer = await fetch(from + path, { headers })
  return { status: answer.status, cache: answer.headers.get('cache-control'), type: answer.headers.get('content-type'), size: (await answer.arrayBuffer()).byteLength, headers: answer.headers }
}

test('a locked part is refused to a guest, also right after a member heard it', async () => {
  const { client, id } = await signUp()
  const path = sound('truyen-kieu', 12)
  expect(await get(path)).toMatchObject({ status: 403, cache: 'private, no-store' })
  expect(await get(path, await as(client))).toMatchObject({ status: 403, cache: 'private, no-store' })
  expect(await buyTier(client, 'platinum')).toBeNull()
  // A refusal is not remembered: whoever has just paid does not wait.
  expect(await get(path, await as(client))).toMatchObject({ status: 200, type: 'audio/mpeg', cache: 'private, no-store' })
  expect(await get(path)).toMatchObject({ status: 403 })
  expect(await get(path, { Authorization: 'Bearer khong-phai-token' })).toMatchObject({ status: 403 })

  // Another server has not asked yet, and the tier has ended meanwhile.
  sql(`update public.profiles set expires_at = now() - interval '1 second' where id = '${id}'`)
  expect(await get(path, await as(client), await start(createMedia(settings)))).toMatchObject({ status: 403 })
})

test('the free ebook and the first twelve paragraphs are open to everyone', async () => {
  const open = { status: 200, type: 'audio/mpeg', cache: 'public, max-age=31536000, immutable' }
  expect(await get(sound('truyen-kieu', 11))).toMatchObject(open)
  expect(await get(sound('thach-lam-ba-truyen-ngan', 13))).toMatchObject(open)
  expect(await get('/api/audio/truyen-kieu/manifest')).toMatchObject({ status: 200, type: 'application/json', cache: 'no-cache' })
  expect(await get('/api/audio/khong-co/manifest')).toMatchObject({ status: 404, type: 'application/json' })
  expect(await get('/healthz')).toMatchObject({ status: 200 })
})

test('nothing outside the two folders can be named', async () => {
  const file = sound('truyen-kieu', 0).split('/').at(-1)!
  for (const path of [
    '/api/audio/..%2f..%2fpackage.json/manifest',
    '/api/audio/truyen-kieu/..%2f/manifest.json',
    `/api/audio/truyen-kieu/nu-bac/${file}%00`,
    `/api/audio/truyen-kieu/nu-bac/${file.toUpperCase()}`,
    `/api/audio/Truyen-Kieu/nu-bac/${file}`,
    `/api/audio/truyen-kieu/nam-nam/${file}`,
    '/api/audio/truyen-kieu/manifest.json',
    '/api/media/covers/..%2f..%2faudio%2ftruyen-kieu%2fmanifest.json',
    '/api/media/covers/0123456789abcdef.webp',
    '/',
  ]) {
    expect(await get(path), path).toMatchObject({ status: 404, cache: 'private, no-store' })
  }
})

test('without an answer about rights nothing locked is given out', async () => {
  const lost = await start(createMedia({ ...settings, SUPABASE_URL: 'http://127.0.0.1:9' }))
  const broken = await start(createMedia({ ...settings, SUPABASE_URL: await start(createServer((_, answer) => answer.writeHead(500).end('true'))) }))
  for (const server of [lost, broken]) {
    expect(await get(sound('truyen-kieu', 12), { Authorization: 'Bearer a.b.c' }, server)).toMatchObject({ status: 503, cache: 'private, no-store' })
    expect(await get(sound('truyen-kieu', 12), {}, server)).toMatchObject({ status: 503 })
    expect(await get(sound('truyen-kieu', 11), {}, server)).toMatchObject({ status: 200 })
  }
})

test('a part of a file can be asked for', async () => {
  const path = sound('truyen-kieu', 0)
  const { size } = await get(path)
  const answer = await get(path, { Range: 'bytes=0-99' })
  expect(answer).toMatchObject({ status: 206, size: 100 })
  expect(answer.headers.get('content-range')).toBe(`bytes 0-99/${size}`)
  expect(await get(path, { Range: `bytes=${size - 10}-` })).toMatchObject({ status: 206, size: 10 })
  expect(await get(path, { Range: 'bytes=-10' })).toMatchObject({ status: 206, size: 10 })
  expect(await get(path, { Range: `bytes=0-${size * 2}` })).toMatchObject({ status: 206, size })
  expect(await get(path, { Range: `bytes=${size}-` })).toMatchObject({ status: 416 })
})

const send = async (body: BodyInit, headers: Record<string, string> = {}) => {
  const answer = await fetch(`${site}/api/media/covers`, { method: 'POST', body, headers })
  return { status: answer.status, ...((await answer.json()) as { path?: string; error?: string }) }
}
const picture = (format: 'jpeg' | 'png' | 'webp') =>
  sharp({ create: { width: 900, height: 900, channels: 3, background: '#e3ff3b' } }).toFormat(format).toBuffer()

test('a cover needs an admin with the emailed code', async () => {
  const jpeg = new Uint8Array(await picture('jpeg'))
  const { client, email, id } = await signUp()
  expect((await send(jpeg)).status).toBe(403)
  expect((await send(jpeg, await as(client))).status).toBe(403)
  sql(`insert into public.admin_users (user_id) values ('${id}')`)
  const byPassword = newClient()
  expect((await byPassword.auth.signInWithPassword({ email, password })).error).toBeNull()
  expect((await send(jpeg, await as(byPassword))).status).toBe(403)
  expect(existsSync(join(folder, 'covers')) ? readdirSync(join(folder, 'covers')) : []).toEqual([])
  const saved = await send(jpeg, await as(client))
  expect(saved.status).toBe(201)
  expect(saved.path).toMatch(/^\/api\/media\/covers\/[0-9a-f]{16}\.webp$/)
})

test('only real pictures up to 5 MB become a cover', async () => {
  const { client, id } = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${id}')`)
  const admin = await as(client)
  for (const format of ['jpeg', 'png', 'webp'] as const) {
    const { status, path } = await send(new Uint8Array(await picture(format)), admin)
    expect(status, format).toBe(201)
    const answer = await fetch(site + path)
    expect(answer.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(answer.headers.get('content-type')).toBe('image/webp')
    const bytes = Buffer.from(await answer.arrayBuffer())
    expect(path).toContain(createHash('sha256').update(bytes).digest('hex').slice(0, 16))
    expect(await sharp(bytes).metadata()).toMatchObject({ format: 'webp', width: 600, height: 900 })
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>alert(1)</script></svg>'
  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
  for (const [name, body] of Object.entries({ svg, html: '<!doctype html><p>png</p>', gif: new Uint8Array(gif), nothing: '', 'half a jpeg': new Uint8Array(await picture('jpeg')).slice(0, 400) })) {
    expect((await send(body, { ...admin, 'Content-Type': 'image/png' })).status, name).toBe(415)
  }
  expect((await send(new Uint8Array(6_000_000), admin)).status).toBe(413)
})
