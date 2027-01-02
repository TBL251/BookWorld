import { getSupabase } from '../lib/supabase'
import { isRecord } from './localRecord'
import { isSpeakable, isSpeechSupported, narrate, VOICES, waitForVoice } from './speech'

interface Part {
  file: string
  seconds: number
}

/** The recordings of an ebook. `text` is the mark of the paragraph as it was read, to notice that it has changed. */
export interface Manifest {
  voices: Record<string, Record<`c${number}-b${number}`, { text: string; parts: Part[] }>>
}

/** Null without the service or without recordings, for any reason: the voice of the browser reads then. */
export async function loadManifest(ebookId: string): Promise<Manifest | null> {
  try {
    const answer = await fetch(`/api/audio/${ebookId}/manifest`, { signal: AbortSignal.timeout(10_000) })
    const found: unknown = answer.ok ? await answer.json() : null
    return isRecord(found) && isRecord(found.voices) ? (found as unknown as Manifest) : null
  } catch {
    return null
  }
}

/** The chosen voice, or the first that has recordings. Undefined when none has. */
export const recordedVoice = ({ voices }: Manifest, chosen: string) =>
  [chosen, ...VOICES.map(({ id }) => id)].find((id) => Object.keys(voices[id] ?? {}).length > 0)

/** The first eight digits of the SHA-256, as scripts/generate-audio.py writes them. */
export async function markOf(text: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return [...bytes.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Sixteen samples of silence. */
const SILENCE = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA'
/** One for the whole visit: a phone lets a page play only what a finger has started, and remembers that by the element. */
let player: HTMLAudioElement | undefined
let rate = 1

/** Call it inside the press, before any await. */
export function unlockAudio() {
  if (player) return
  player = new Audio()
  player.src = SILENCE
  player.play().catch(() => {})
}

/** Also while something plays. Without the default a new file would begin at the normal speed. */
export function setRate(next: number) {
  rate = next
  if (player) player.defaultPlaybackRate = player.playbackRate = next
}

const KEPT = 10
/** Files that have come or are on their way, the one used last at the end. */
const files = new Map<string, Promise<string>>()

/** A player cannot send who is asking, so every file is fetched, and played from memory. */
async function fetchFile(path: string) {
  const { session } = (await (await getSupabase()).auth.getSession()).data
  const answer = await fetch(path, {
    headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
    signal: AbortSignal.timeout(20_000),
  })
  if (answer.status === 403) throw new Silent('denied')
  if (!answer.ok || !answer.headers.get('content-type')?.startsWith('audio/')) throw new Error(`No recording: ${answer.status}`)
  return URL.createObjectURL(await answer.blob())
}

function load(path: string) {
  const url = files.get(path) ?? fetchFile(path)
  files.delete(path)
  files.set(path, url)
  url.catch(() => files.delete(path))
  for (const [old, gone] of files) {
    if (files.size <= KEPT) break
    files.delete(old)
    gone.then(URL.revokeObjectURL, () => {})
  }
  return url
}

/** Why nothing is heard: the right to it has ended, or there is neither a recording nor a voice in the browser. */
export type Silence = 'denied' | 'missing' | 'broken'
class Silent extends Error {
  reason: Silence
  constructor(reason: Silence) {
    super(reason)
    this.reason = reason
  }
}

interface Recorded {
  ebookId: string
  manifest: Manifest
  voice: string
  chapter: number
  blocks: string[]
  from: number
  onBlock: (index: number) => void
  onEnd: () => void
  onError: (reason: Silence) => void
}

/** Where the last one was stopped, to go on from there. */
let left: { path: string; time: number } | null = null

/**
 * Like `narrate`: reads from one paragraph to the end, and returns what stops it. A paragraph that has no recording, has
 * changed since, or cannot be fetched is read by the voice of the browser.
 */
export function playRecorded({ ebookId, manifest, voice, chapter, blocks, from, onBlock, onEnd, onError }: Recorded): () => void {
  let active = true
  let now = ''
  let hush = () => {}
  unlockAudio()
  const sound = player!

  const partsOf = async (index: number) => {
    const recording = index < blocks.length ? manifest.voices[voice][`c${chapter}-b${index}`] : undefined
    if (!recording || recording.text !== (await markOf(blocks[index]))) return []
    return recording.parts.map(({ file }) => `/api/audio/${ebookId}/${voice}/${file}`)
  }

  const play = (url: string, time: number) =>
    new Promise<void>((resolve, reject) => {
      const over = new AbortController()
      const { signal } = over
      hush = () => over.abort()
      sound.addEventListener('ended', () => resolve(), { signal })
      sound.addEventListener('error', () => reject(new Error('Not playable')), { signal })
      if (time > 0) sound.addEventListener('loadedmetadata', () => (sound.currentTime = time), { signal, once: true })
      sound.src = url
      setRate(rate)
      sound.play().catch((error) => active && reject(error.name === 'NotAllowedError' ? new Silent('broken') : error))
    }).finally(() => hush())

  /** False when the recording could not be had. */
  const playParts = async (index: number, parts: string[]) => {
    const start = left ? parts.indexOf(left.path) : -1
    for (let part = Math.max(0, start); part < parts.length; part++) {
      try {
        const url = load(parts[part])
        // The next two are ready by the time they are needed. What is wrong with them is said when it is their turn.
        void Promise.all([partsOf(index + 1), partsOf(index + 2)]).then((others) => {
          for (const path of [...parts.slice(part + 1), ...others.flat()].slice(0, 2)) load(path).catch(() => {})
        })
        const ready = await url
        if (!active) return true
        now = parts[part]
        await play(ready, part === start ? left!.time : 0)
      } catch (error) {
        if (error instanceof Silent) throw error
        return false
      }
      if (!active) return true
    }
    return true
  }

  const speak = async (text: string) => {
    const own = isSpeechSupported() ? await waitForVoice() : null
    if (!active) return
    if (!own) throw new Silent('missing')
    await new Promise<void>((resolve, reject) => {
      hush = narrate({ blocks: [text], from: 0, voice: own, rate, onBlock: () => {}, onEnd: resolve, onError: () => reject(new Silent('broken')) })
    })
  }

  const run = async () => {
    for (let index = from; index < blocks.length; index++) {
      if (!isSpeakable(blocks[index])) continue
      const parts = await partsOf(index)
      if (!active) return
      onBlock(index)
      if (parts.length === 0 || !(await playParts(index, parts))) await speak(blocks[index])
      if (!active) return
      now = ''
      left = null
    }
    onEnd()
  }
  run().catch((error) => active && onError(error instanceof Silent ? error.reason : 'broken'))

  return () => {
    active = false
    left = now ? { path: now, time: sound.currentTime } : null
    hush()
    sound.pause()
  }
}
