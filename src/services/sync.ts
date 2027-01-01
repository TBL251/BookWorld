import { dropRequests, getSupabase, isRemote } from '../lib/supabase'
import { isRecord, readRecord, writeRecord } from './localRecord'
import { changedParts, merge, type Parts } from './merge'
import { isProgress, loadProgress, progressOf, progressParts, saveProgress, startedEbooks } from './reading'
import { isTracker, loadTracker, saveTracker, trackerOf, trackerParts } from './tracker'

// The notebook and the marks are kept in this browser and sent a moment later. A second copy says what the server had
// the last time. Whatever differs from it was changed here and is not sent yet, also after a reload or days later.
// Only those parts are put on top of what the server has now, so devices do not write over each other.
// shortcut: two devices that save within the same fraction of a second can still lose one change, merge in a database
// function if that ever matters.
const DELAY = 1000
const CONFIRMED_KEY = 'bookworld:confirmed:v1'

/** The notebook of an account, or its place and marks in one ebook. */
interface Thing {
  accountId: string
  key: string
  read: () => Parts
  /** False when the browser refuses to store. */
  write: (parts: Parts) => boolean
  /** Null when the server has nothing. Throws when it cannot be read: writing then could remove everything. */
  fetch: () => Promise<Parts | null>
  send: (parts: Parts, placeOnly: boolean) => PromiseLike<{ error: { code?: string } | null }>
}

const notebook = (accountId: string): Thing => ({
  accountId,
  key: `${accountId}/tracker`,
  read: () => trackerParts(loadTracker(accountId)),
  write: (parts) => saveTracker(accountId, trackerOf(parts)),
  async fetch() {
    const { data, error } = await (await getSupabase()).from('trackers').select('data').retry(false).maybeSingle<{ data: unknown }>()
    if (error) throw error
    if (!data) return null
    if (!isTracker(data.data)) throw new Error('The notebook on the server is damaged')
    return trackerParts(data.data)
  },
  send: async (parts) => (await getSupabase()).from('trackers').upsert({ data: trackerOf(parts) }),
})

const ebook = (accountId: string, ebookId: string): Thing => ({
  accountId,
  key: `${accountId}/reading/${ebookId}`,
  read: () => progressParts(loadProgress(accountId, ebookId)),
  write: (parts) => saveProgress(accountId, ebookId, progressOf(parts)),
  async fetch() {
    const table = (await getSupabase()).from('reading_progress')
    const { data, error } = await table.select('chapter, block, percent, marks').eq('ebook_id', ebookId).retry(false).maybeSingle<unknown>()
    if (error) throw error
    if (!data) return null
    if (!isProgress(data)) throw new Error('The place on the server is damaged')
    return progressParts(data)
  },
  async send(parts, placeOnly) {
    const { chapter, block, percent, marks } = progressOf(parts)!
    return (await getSupabase()).from('reading_progress').upsert({ ebook_id: ebookId, chapter, block, percent, ...(!placeOnly && { marks }) })
  },
})

const thingsOf = (accountId: string) => [notebook(accountId), ...startedEbooks(accountId).map((ebookId) => ebook(accountId, ebookId))]

const confirmed = (thing: Thing) => readRecord(CONFIRMED_KEY)[thing.key] as Parts | undefined
const unsent = (thing: Thing) => changedParts(confirmed(thing) ?? {}, thing.read())

/** Never the second without the first: old parts would then pass for changes. False when the browser refuses to store. */
const store = (thing: Thing, parts: Parts, server: Parts) =>
  thing.write(parts) && writeRecord(CONFIRMED_KEY, { ...readRecord(CONFIRMED_KEY), [thing.key]: server })

/** Runs one request at a time, so a slow answer never overwrites a newer change. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve()
  return <T,>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work, work)
    last = next.catch(() => undefined)
    return next
  }
}
let queue = createQueue()
let round = 0

/** The returned function is true as long as `startOver()` has not been called since. */
export function thisRound() {
  const mine = round
  return () => mine === round
}

/**
 * Loading the shop waits here as well, because it brings these things along. Work of an earlier round neither starts nor
 * answers: it would run in the name of whoever signed in since.
 */
export function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const current = thisRound()
  return new Promise((resolve, reject) => {
    queue(() => (current() ? work() : Promise.reject(new Error('Signed out meanwhile')))).then(
      (value) => current() && resolve(value),
      (error: unknown) => current() && reject(error as Error),
    )
  })
}

/** For leaving the account while the network hangs: nothing waits for what was asked before. */
export function startOver() {
  dropRequests()
  queue = createQueue()
  round += 1
}

const waiting = new Map<string, { thing: Thing; timer: number }>()
/** What the server does not take, such as a notebook that is too large. Tried again after the next change. */
const refused = new Set<string>()
const refusals = new EventTarget()
export function onRefused(callback: () => void) {
  refusals.addEventListener('refused', callback)
  return () => refusals.removeEventListener('refused', callback)
}

async function send(thing: Thing) {
  const current = thisRound()
  if (unsent(thing).length === 0) return
  // Never compared with the server, such as an ebook opened here for the first time: another device may have been further.
  if (!confirmed(thing)) {
    const server = await thing.fetch()
    if (!current()) return
    receive(thing, server)
  }
  const changed = unsent(thing)
  if (changed.length === 0) return
  const base = confirmed(thing) ?? {}
  const mine = thing.read()
  // The place alone goes without the marks, which then stay as they are on the server.
  const placeOnly = changed.join() === 'place'
  const sent = placeOnly ? mine : merge(base, mine, (await thing.fetch()) ?? {})
  const { error } = await thing.send(sent, placeOnly)
  // This browser has forgotten the account since.
  if (!current()) return
  if (error) {
    // Classes 22 and 23 are about the value itself, so the same value is refused again.
    if (/^2[23]/.test(error.code ?? '')) {
      refused.add(thing.key)
      refusals.dispatchEvent(new Event('refused'))
    }
    throw error
  }
  // What was changed while this was on its way stays, and goes next.
  const stored = store(thing, merge(mine, thing.read(), sent), placeOnly ? { ...base, place: sent.place } : sent)
  if (stored && unsent(thing).length > 0) schedule(thing)
}

function cancel({ key }: Thing) {
  clearTimeout(waiting.get(key)?.timer)
  waiting.delete(key)
}

/** Without success it stays different from what is confirmed, and goes along the next time. */
function attempt(thing: Thing) {
  cancel(thing)
  return inOrder(() => send(thing)).catch(() => undefined)
}

/** Sends once the visitor pauses, with whatever is stored by then. */
function schedule(thing: Thing) {
  if (!isRemote || refused.has(thing.key)) return
  cancel(thing)
  waiting.set(thing.key, { thing, timer: window.setTimeout(() => void attempt(thing), DELAY) })
}

function changedNow(thing: Thing) {
  refused.delete(thing.key)
  schedule(thing)
}
export const syncProgress = (accountId: string, ebookId: string) => changedNow(ebook(accountId, ebookId))
export const syncTracker = (accountId: string) => changedNow(notebook(accountId))

/** Where an ebook opens by itself. Nobody has read on from there. */
const isOpening = (place: unknown) => isRecord(place) && place.chapter === 0 && place.block === 0

/** What to compare with while nothing is confirmed. */
function firstBase({ accountId }: Thing, mine: Parts, server: Parts | null): Parts {
  if (!server) return {}
  // Nothing of this account was ever confirmed: the copy is from before that was written down, and the server is right.
  // The notebook is always written down, and after the ebooks: see `receiveReading`.
  if (!(`${accountId}/tracker` in readRecord(CONFIRMED_KEY))) return mine
  // An ebook that is new here. Its marks join the others, and opening it takes back no place.
  return isOpening(mine.place) ? { place: mine.place } : {}
}

/** Takes in what the server has, and keeps what it does not know yet. */
function receive(thing: Thing, server: Parts | null) {
  const mine = thing.read()
  const base = confirmed(thing) ?? firstBase(thing, mine, server)
  if (store(thing, merge(base, mine, server ?? {}), server ?? {}) && unsent(thing).length > 0) schedule(thing)
}

/** Damaged rows are left alone, here and there. Call it before `receiveTracker`, whose record tells an ebook that is new here from an old copy. */
export function receiveReading(accountId: string, rows: Record<string, unknown>) {
  for (const ebookId of new Set([...Object.keys(rows), ...startedEbooks(accountId)])) {
    const row = rows[ebookId]
    if (row === undefined) receive(ebook(accountId, ebookId), null)
    else if (isProgress(row)) receive(ebook(accountId, ebookId), progressParts(row))
  }
}
/** `data` is undefined when there is no row. */
export function receiveTracker(accountId: string, data: unknown) {
  if (data === undefined) receive(notebook(accountId), null)
  else if (isTracker(data)) receive(notebook(accountId), trackerParts(data))
}

/** Sends everything that is left. False when something stays behind. */
export async function sendAll(accountId: string) {
  await Promise.all(thingsOf(accountId).filter((thing) => unsent(thing).length > 0).map(attempt))
  return thingsOf(accountId).every((thing) => unsent(thing).length === 0)
}

/** Removes what this browser keeps of an account, sent or not. */
export function forget(accountId: string) {
  thingsOf(accountId).forEach(cancel)
  for (const ebookId of startedEbooks(accountId)) saveProgress(accountId, ebookId, null)
  saveTracker(accountId, null)
  writeRecord(CONFIRMED_KEY, Object.fromEntries(Object.entries(readRecord(CONFIRMED_KEY)).filter(([key]) => !key.startsWith(`${accountId}/`))))
}

if (isRemote) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') for (const { thing } of [...waiting.values()]) void attempt(thing)
  })
}
