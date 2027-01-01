import { beforeEach, expect, test, vi } from 'vitest'
import {
  addSession,
  dayOf,
  daysOf,
  emptyTracker,
  loadTracker,
  removeSession,
  saveTracker,
  setGoals,
  setShelf,
  toTracker,
  totalsByDay,
  trackerOf,
  trackerParts,
  validateSession,
  type Session,
} from './tracker'

const session = (values: Partial<Session> = {}): Session => ({
  id: 'a',
  bookId: 'so-do',
  date: '2026-12-28',
  pages: 20,
  minutes: 30,
  ...values,
})

test('days follow the calendar in Vietnam', () => {
  // 17:30 UTC is already the next day in Hà Nội.
  expect(dayOf(new Date('2026-12-28T17:30:00Z'))).toBe('2026-12-29')
  expect(dayOf(new Date('2026-12-28T16:30:00Z'))).toBe('2026-12-28')
})

test('a week runs Monday to Sunday, across a year end; a month has all its days', () => {
  const week = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']
  expect(daysOf('week', '2026-12-28')).toEqual(week)
  expect(daysOf('week', '2027-01-03')).toEqual(week)
  expect(daysOf('month', '2027-02-10')).toHaveLength(28)
  expect(daysOf('month', '2028-02-10').at(-1)).toBe('2028-02-29')
})

test('sessions of one day add up and other days stay out', () => {
  const sessions = [session(), session({ id: 'b', pages: 5, minutes: 0 }), session({ id: 'c', date: '2026-12-21' })]
  const totals = totalsByDay(sessions, daysOf('week', '2026-12-28'))
  expect(totals[0]).toEqual({ date: '2026-12-28', pages: 25, minutes: 30 })
  expect(totals.slice(1).every((day) => day.pages === 0)).toBe(true)
})

test('a session moves the book to "Đang đọc" unless it is finished', () => {
  expect(addSession(setShelf(emptyTracker, 'so-do', 'want'), session()).shelves).toEqual({ 'so-do': 'reading' })
  expect(addSession(setShelf(emptyTracker, 'so-do', 'done'), session()).shelves).toEqual({ 'so-do': 'done' })
  const late = addSession(addSession(emptyTracker, session()), session({ id: 'old', date: '2026-12-01' }))
  expect(late.sessions.map((item) => item.id)).toEqual(['a', 'old'])
  expect(removeSession(late, 'a').sessions.map((item) => item.id)).toEqual(['old'])
  expect(setShelf(late, 'so-do', null).shelves).toEqual({})
})

test('wrong sessions are refused field by field', () => {
  const check = (values: Partial<Session>) => Object.keys(validateSession(session(values), '2026-12-28'))
  expect(check({})).toEqual([])
  expect(check({ pages: 0 })).toEqual([])
  expect(check({ pages: 0, minutes: 0 })).toEqual(['pages'])
  expect(check({ date: '2026-12-29' })).toEqual(['date'])
  expect(check({ date: '2026-02-31' })).toEqual(['date'])
  expect(check({ bookId: 'khong-co', pages: 1.5, minutes: -1 })).toEqual(['bookId', 'pages', 'minutes'])
  expect(check({ pages: Number.NaN })).toEqual(['pages'])
})

test('goals stay in range', () => {
  expect(setGoals(emptyTracker, { week: -5, month: 1e9 }).goals).toEqual({ week: 0, month: 20_000 })
  expect(setGoals(emptyTracker, { week: Number.NaN, month: 99.9 }).goals).toEqual({ week: 0, month: 99 })
})

test('damaged data reads as empty, and unknown books are kept', () => {
  for (const bad of [null, [], { shelves: {} }, { ...emptyTracker, shelves: { 'so-do': 'x' } }, { ...emptyTracker, sessions: [{}] }]) {
    expect(toTracker(bad)).toEqual(emptyTracker)
  }
  const old = { ...emptyTracker, shelves: { 'da-xoa': 'done', 'so-do': 'done' }, sessions: [session({ bookId: 'da-xoa' })] }
  expect(toTracker(old)).toEqual(old)
})

test('the notebook comes back from its parts, the newest day first', () => {
  const sessions = [session({ id: 'b', date: '2026-12-29' }), session({ id: 'c' }), session({ id: 'a' })]
  const notebook = { shelves: { 'so-do': 'reading' as const }, sessions, goals: { week: 120, month: 0 } }
  const parts = trackerParts(notebook)
  expect(Object.keys(parts)).toEqual(['shelf/so-do', 'session/b', 'session/c', 'session/a', 'goal/week'])
  expect(trackerOf(parts)).toEqual(notebook)
  // One that another device added arrives at the end.
  const late = session({ id: 'd', date: '2026-12-30' })
  expect(trackerOf({ ...parts, 'session/d': late }).sessions).toEqual([late, ...sessions])
  expect(trackerOf({})).toEqual(emptyTracker)
  expect(trackerParts(emptyTracker)).toEqual({})
})

beforeEach(() => {
  const stored: Record<string, string> = {}
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => (stored[key] = value),
  })
})

test('each account has its own notebook', () => {
  const minh = setShelf(emptyTracker, 'so-do', 'done')
  expect(saveTracker('minh', minh)).toBe(true)
  saveTracker('linh', setShelf(emptyTracker, 'chi-pheo', 'want'))
  expect(loadTracker('minh')).toEqual(minh)
  saveTracker('minh', null)
  expect(loadTracker('minh')).toEqual(emptyTracker)
  expect(loadTracker('linh').shelves).toEqual({ 'chi-pheo': 'want' })
})
