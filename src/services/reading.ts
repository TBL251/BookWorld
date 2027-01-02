import type { Chapter, Ebook } from '../data/ebooks'
import { tierRank, type TierId } from '../data/membership'
import { accountRecord, isRecord, parseRecord, readRecord, writeRecord } from './localRecord'
import type { Parts } from './merge'
import { RATES, VOICES } from './speech'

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
  /** Id of a recorded voice. */
  voice: string
}

/** Blocks of the first chapter that anyone may read. */
export const SAMPLE_BLOCKS = 12
export const SIZES = [16, 18, 20, 23, 26]

const PREFIX = 'bookworld:'
const READING_KEY = `${PREFIX}reading:v1`
const SETTINGS_KEY = `${PREFIX}reader:v1`

/** Guests may read what the free tier may read. Online, the server checks this again: `get_ebook` in 012. */
export const canRead = (tier: TierId | undefined, ebook: Ebook) => tierRank(tier ?? 'free') >= tierRank(ebook.requiredTier)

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

const record = accountRecord(READING_KEY)
export const readReading = record.read
export const onReadingChanged = record.watch

export function progressIn(raw: string | null, accountId: string | null, ebookId: string): Progress | null {
  const saved = accountId && parseRecord(raw)[progressKey(accountId, ebookId)]
  return isProgress(saved) ? saved : null
}
export const loadProgress = (accountId: string | null, ebookId: string) => progressIn(readReading(), accountId, ebookId)

/** Null removes it. False when the browser refuses to store. */
export const saveProgress = (accountId: string, ebookId: string, progress: Progress | null) => record.save(progressKey(accountId, ebookId), progress)

/** The ebooks that this browser knows a place in. */
export const startedEbooks = (accountId: string) =>
  Object.keys(readRecord(READING_KEY)).flatMap((key) => (key.startsWith(`${accountId}/`) ? [key.slice(accountId.length + 1)] : []))

/** The place where the reader stopped, and each mark with its note. */
export const progressParts = (progress: Progress | null): Parts =>
  progress
    ? {
        place: { chapter: progress.chapter, block: progress.block, percent: progress.percent },
        ...Object.fromEntries(progress.marks.map(({ chapter, block, note }) => [`mark/${chapter}/${block}`, note])),
      }
    : {}

/** Null without a place: there is none without having opened the ebook. */
export function progressOf({ place, ...marks }: Parts): Progress | null {
  if (!place) return null
  return {
    ...(place as Omit<Progress, 'marks'>),
    marks: Object.entries(marks)
      .map(([key, note]) => {
        const [, chapter, block] = key.split('/').map(Number)
        return { chapter, block, note: note as string }
      })
      .sort((a, b) => a.chapter - b.chapter || a.block - b.block),
  }
}

export function loadSettings(): ReaderSettings {
  const { size, dark, airy, rate, voice } = readRecord(SETTINGS_KEY)
  return {
    size: SIZES.includes(size as number) ? (size as number) : 18,
    dark: dark === true,
    airy: airy === true,
    rate: RATES.includes(rate as number) ? (rate as number) : 1,
    voice: (VOICES.find(({ id }) => id === voice) ?? VOICES[0]).id,
  }
}

export const saveSettings = (settings: ReaderSettings) => writeRecord(SETTINGS_KEY, settings)
