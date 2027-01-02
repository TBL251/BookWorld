import { beforeEach, expect, test, vi } from 'vitest'
import { books } from '../data/books'
import { ebooks } from '../data/ebooks'
import { tiers } from '../data/membership'
import { loadFile } from './ebookText'
import {
  canRead,
  findMark,
  loadProgress,
  loadSettings,
  percentAt,
  progressOf,
  progressParts,
  SAMPLE_BLOCKS,
  sampleOf,
  saveProgress,
  setNote,
  startedEbooks,
  toggleMark,
} from './reading'

let stored: Record<string, string>
beforeEach(() => {
  stored = {}
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => (stored[key] = value),
  })
})

test('every tier unlocks one more ebook, and guests read like Free', () => {
  expect(tiers.map((tier) => ebooks.filter((ebook) => canRead(tier.id, ebook)).length)).toEqual([1, 2, 3, 4])
  expect(ebooks.filter((ebook) => canRead(undefined, ebook)).map((ebook) => ebook.requiredTier)).toEqual(['free'])
})

test.each(ebooks)('$title has clean text, a store book and more than a sample', async (ebook) => {
  const chapters = await loadFile(ebook.id)
  expect(books.some((book) => book.id === ebook.bookId)).toBe(true)
  for (const { title, blocks } of chapters) {
    expect(title).toBeTruthy()
    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) expect(block).not.toMatch(/[{}<>|=\u00d0]|Thể loại:/)
  }
  const [sample, ...rest] = sampleOf(chapters)
  expect(rest).toEqual([])
  expect(sample.blocks.length).toBeLessThanOrEqual(SAMPLE_BLOCKS)
  expect(chapters.flatMap((chapter) => chapter.blocks).length).toBeGreaterThan(sample.blocks.length)
})

test('Truyện Kiều is complete', async () => {
  const chapters = await loadFile('truyen-kieu')
  expect(chapters.flatMap((chapter) => chapter.blocks.join('\n').split('\n'))).toHaveLength(3254)
})

test('percent counts all chapters', () => {
  const chapters = [
    { title: 'a', blocks: ['1', '2'] },
    { title: 'b', blocks: ['3', '4'] },
  ]
  expect(percentAt(chapters, { chapter: 0, block: 0 })).toBe(25)
  expect(percentAt(chapters, { chapter: 1, block: 1 })).toBe(100)
})

test('marks toggle, stay in reading order and hold a note', () => {
  let marks = toggleMark(toggleMark([], { chapter: 1, block: 0 }), { chapter: 0, block: 5 })
  expect(marks.map((mark) => mark.chapter)).toEqual([0, 1])
  marks = setNote(marks, { chapter: 1, block: 0 }, 'hay')
  expect(findMark(marks, { chapter: 1, block: 0 })?.note).toBe('hay')
  expect(toggleMark(marks, { chapter: 1, block: 0 })).toHaveLength(1)
})

test('the place and the marks come back from their parts, in reading order', () => {
  const marks = [
    { chapter: 0, block: 12, note: '' },
    { chapter: 1, block: 2, note: 'hay' },
  ]
  const progress = { chapter: 1, block: 3, percent: 40, marks }
  const parts = progressParts(progress)
  expect(parts).toEqual({ place: { chapter: 1, block: 3, percent: 40 }, 'mark/0/12': '', 'mark/1/2': 'hay' })
  expect(progressOf(Object.fromEntries(Object.entries(parts).reverse()))).toEqual(progress)
  expect(progressParts(null)).toEqual({})
  expect(progressOf({})).toBeNull()
})

test('progress is kept per account; guests save nothing; damaged data is ignored', () => {
  const progress = { chapter: 0, block: 3, percent: 10, marks: [] }
  saveProgress('minh', 'truyen-kieu', progress)
  saveProgress('linh', 'truyen-kieu', { ...progress, block: 1 })
  expect(loadProgress('minh', 'truyen-kieu')).toEqual(progress)
  expect(loadProgress('linh', 'truyen-kieu')?.block).toBe(1)
  expect(loadProgress(null, 'truyen-kieu')).toBeNull()
  expect(startedEbooks('minh')).toEqual(['truyen-kieu'])
  saveProgress('minh', 'truyen-kieu', null)
  expect(loadProgress('minh', 'truyen-kieu')).toBeNull()
  expect(startedEbooks('minh')).toEqual([])

  stored['bookworld:reading:v1'] = '{"minh/truyen-kieu":{"chapter":-1}}'
  expect(loadProgress('minh', 'truyen-kieu')).toBeNull()
  stored['bookworld:reader:v1'] = '{"size":999,"voice":"robot"}'
  expect(loadSettings()).toEqual({ size: 18, dark: false, airy: false, rate: 1, voice: 'nu-bac' })
})
