import type { Chapter, Ebook } from '../data/ebooks'
import { tiers, type TierId } from '../data/membership'
import { isRecord, readRecord, writeRecord } from './localRecord'
import { RATES } from './speech'

export interface Position {
  chapter: number
  block: number
}

export interface Mark extends Position {
  note: string
}

export interface Progress extends Position {
  /** Share of the whole text, 0 to 100. */
  percent: number
  marks: Mark[]
}

export interface ReaderSettings {
  size: number
  dark: boolean
  /** More space between the lines. */
  airy: boolean
  /** Speed of the read-aloud voice. */
  rate: number
}

/** Blocks of the first chapter that anyone may read. */
export const SAMPLE_BLOCKS = 12
export const SIZES = [16, 18, 20, 23, 26]

const PREFIX = 'bookworld:'
const READING_KEY = `${PREFIX}reading:v1`
const SETTINGS_KEY = `${PREFIX}reader:v1`

const rank = (tier: TierId) => tiers.findIndex((item) => item.id === tier)

/** Guests may read what the free tier may read. Online, the server checks this again: `get_ebook` in 012. */
export const canRead = (tier: TierId | undefined, ebook: Ebook) => rank(tier ?? 'free') >= rank(ebook.requiredTier)

export const sampleOf = (chapters: Chapter[]): Chapter[] => [
  { ...chapters[0], blocks: chapters[0].blocks.slice(0, SAMPLE_BLOCKS) },
]

export function percentAt(chapters: Chapter[], { chapter, block }: Position) {
  const before = chapters.slice(0, chapter).reduce((sum, item) => sum + item.blocks.length, 0)
  const total = chapters.reduce((sum, item) => sum + item.blocks.length, 0)
  return Math.round(((before + block + 1) / total) * 100)
}

const samePlace = (a: Position, b: Position) => a.chapter === b.chapter && a.block === b.block

export const findMark = (marks: Mark[], place: Position) => marks.find((mark) => samePlace(mark, place))

export function toggleMark(marks: Mark[], place: Position): Mark[] {
  if (findMark(marks, place)) return marks.filter((mark) => !samePlace(mark, place))
  return [...marks, { ...place, note: '' }].sort((a, b) => a.chapter - b.chapter || a.block - b.block)
}

export const setNote = (marks: Mark[], place: Position, note: string) =>
  marks.map((mark) => (samePlace(mark, place) ? { ...mark, note } : mark))

const isPosition = (value: unknown) =>
  isRecord(value) && [value.chapter, value.block].every((part) => Number.isInteger(part) && (part as number) >= 0)
export const isProgress = (value: unknown): value is Progress =>
  isRecord(value) &&
  isPosition(value) &&
  typeof value.percent === 'number' &&
  Array.isArray(value.marks) &&
  value.marks.every((mark) => isPosition(mark) && typeof mark.note === 'string')

const progressKey = (accountId: string, ebookId: string) => `${accountId}/${ebookId}`

export function loadProgress(accountId: string | null, ebookId: string): Progress | null {
  if (!accountId) return null
  const saved = readRecord(READING_KEY)[progressKey(accountId, ebookId)]
  return isProgress(saved) ? saved : null
}

/** Merges into the stored value, so another tab's marks are kept. False when the browser refuses to store. */
export function saveProgress(accountId: string, ebookId: string, change: (saved: Progress | null) => Progress) {
  const next = change(loadProgress(accountId, ebookId))
  return writeRecord(READING_KEY, { ...readRecord(READING_KEY), [progressKey(accountId, ebookId)]: next })
}

/** Makes the browser copy of one account equal to the server's; `{}` removes it. Unsent changes are kept by the caller. */
export function replaceProgress(accountId: string, progress: Record<string, Progress>) {
  const others = Object.entries(readRecord(READING_KEY)).filter(
    ([key]) => !key.startsWith(`${accountId}/`) || (Object.keys(progress).length > 0 && !(key.slice(accountId.length + 1) in progress)),
  )
  const own = Object.entries(progress).map(([ebookId, value]) => [progressKey(accountId, ebookId), value])
  return writeRecord(READING_KEY, Object.fromEntries([...others, ...own]))
}

export function loadSettings(): ReaderSettings {
  const { size, dark, airy, rate } = readRecord(SETTINGS_KEY)
  return {
    size: SIZES.includes(size as number) ? (size as number) : 18,
    dark: dark === true,
    airy: airy === true,
    rate: RATES.includes(rate as number) ? (rate as number) : 1,
  }
}

export const saveSettings = (settings: ReaderSettings) => writeRecord(SETTINGS_KEY, settings)
