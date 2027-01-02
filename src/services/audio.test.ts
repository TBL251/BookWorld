import { afterEach, expect, test, vi } from 'vitest'
import { loadManifest, markOf, recordedVoice, type Manifest } from './audio'

afterEach(() => vi.unstubAllGlobals())

const manifest: Manifest = { voices: { 'nam-bac': { 'c0-b0': { text: '0a1b2c3d', parts: [{ file: 'c0-b0-0-0a1b2c3d.mp3', seconds: 1 }] } } } }
const answer = (body: string, type: string, status = 200) => new Response(body, { status, headers: { 'content-type': type } })

test('only a list of recordings counts as one', async () => {
  const load = async (response: Response | Error) => {
    vi.stubGlobal('fetch', () => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)))
    return loadManifest('truyen-kieu')
  }
  expect(await load(answer(JSON.stringify(manifest), 'application/json'))).toEqual(manifest)
  // Without the service `vite preview` and an older nginx answer with the page itself.
  expect(await load(answer('<!doctype html>', 'text/html'))).toBeNull()
  expect(await load(answer('<!doctype html>', 'application/json'))).toBeNull()
  expect(await load(answer('{"error":"…"}', 'application/json', 404))).toBeNull()
  expect(await load(answer('{"voices":[]}', 'application/json'))).toBeNull()
  expect(await load(answer('null', 'application/json'))).toBeNull()
  expect(await load(new TypeError('Failed to fetch'))).toBeNull()
})

test('a paragraph is known by the mark that the recordings carry', async () => {
  // printf 'Trăm năm trong cõi người ta' | sha256sum
  expect(await markOf('Trăm năm trong cõi người ta')).toBe('bacfccec')
})

test('a voice without recordings gives way to the first that has some', () => {
  expect(recordedVoice(manifest, 'nam-bac')).toBe('nam-bac')
  expect(recordedVoice(manifest, 'nu-bac')).toBe('nam-bac')
  expect(recordedVoice({ voices: { 'nu-bac': {} } }, 'nu-bac')).toBeUndefined()
})
