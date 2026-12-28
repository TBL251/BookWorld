import { getSupabase, isRemote } from '../lib/supabase'
import { loadProgress } from './reading'

const DELAY = 1000
const pending = new Map<string, { accountId: string; timer: number }>()

async function push(ebookId: string) {
  const waiting = pending.get(ebookId)
  if (!waiting) return
  clearTimeout(waiting.timer)
  pending.delete(ebookId)
  const progress = loadProgress(waiting.accountId, ebookId)
  if (!progress) return
  const { chapter, block, percent, marks } = progress
  const supabase = await getSupabase()
  // A failed save is retried by the next one; the browser copy is already up to date.
  await supabase.from('reading_progress').upsert({ ebook_id: ebookId, chapter, block, percent, marks })
}

/** Sends the stored place and marks to the server once the reader pauses. */
export function syncProgress(accountId: string, ebookId: string) {
  if (!isRemote) return
  clearTimeout(pending.get(ebookId)?.timer)
  pending.set(ebookId, { accountId, timer: window.setTimeout(() => void push(ebookId), DELAY) })
}

export const isSyncPending = (ebookId: string) => pending.has(ebookId)
export const flushProgress = () => Promise.all([...pending.keys()].map(push))

if (isRemote) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushProgress()
  })
}
