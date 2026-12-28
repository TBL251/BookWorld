import { getSupabase, isRemote } from '../lib/supabase'
import { loadProgress } from './reading'
import { loadTracker } from './tracker'

const DELAY = 1000
const pending = new Map<string, { timer: number; send: () => Promise<unknown> }>()

async function flush(key: string) {
  const waiting = pending.get(key)
  if (!waiting) return
  clearTimeout(waiting.timer)
  pending.delete(key)
  // A failed save is retried by the next one; the browser copy is already up to date.
  await waiting.send().catch(() => undefined)
}

/** Sends once the visitor pauses, with whatever is stored by then. */
function schedule(key: string, send: () => Promise<unknown>) {
  if (!isRemote) return
  clearTimeout(pending.get(key)?.timer)
  pending.set(key, { send, timer: window.setTimeout(() => void flush(key), DELAY) })
}

const readingKey = (ebookId: string) => `reading/${ebookId}`
const TRACKER = 'tracker'

export const syncProgress = (accountId: string, ebookId: string) =>
  schedule(readingKey(ebookId), async () => {
    const progress = loadProgress(accountId, ebookId)
    if (!progress) return
    const { chapter, block, percent, marks } = progress
    await (await getSupabase()).from('reading_progress').upsert({ ebook_id: ebookId, chapter, block, percent, marks })
  })

// shortcut: the whole notebook is one row and the last device to save wins, split it into tables if people
// start editing on two devices at once.
export const syncTracker = (accountId: string) =>
  schedule(TRACKER, async () => {
    await (await getSupabase()).from('trackers').upsert({ data: loadTracker(accountId) })
  })

export const isProgressPending = (ebookId: string) => pending.has(readingKey(ebookId))
export const isTrackerPending = () => pending.has(TRACKER)
export const flushAll = () => Promise.all([...pending.keys()].map(flush))

if (isRemote) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushAll()
  })
}
