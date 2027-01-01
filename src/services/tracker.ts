import { findBook } from '../data/books'
import { accountRecord, isRecord, parseRecord, without } from './localRecord'
import type { Parts } from './merge'

export const shelves = [
  { id: 'want', name: 'Muốn đọc' },
  { id: 'reading', name: 'Đang đọc' },
  { id: 'done', name: 'Đã đọc' },
] as const
export type ShelfId = (typeof shelves)[number]['id']

export interface Session {
  id: string
  bookId: string
  /** Calendar day in Vietnam, YYYY-MM-DD. */
  date: string
  pages: number
  minutes: number
}

export interface Tracker {
  shelves: Record<string, ShelfId>
  /** Newest first. */
  sessions: Session[]
  /** Pages; 0 means no goal. */
  goals: { week: number; month: number }
}

export type Period = 'week' | 'month'

export const emptyTracker: Tracker = { shelves: {}, sessions: [], goals: { week: 0, month: 0 } }
export const MAX_PAGES = 2000
export const MAX_MINUTES = 1440
export const MAX_GOAL = 20_000

const DAY = 86_400_000
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
export const dayOf = (now: Date) => dayFormatter.format(now)
const addDays = (day: string, count: number) => new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10)

/** All days of the week (Monday first) or calendar month that contains `today`. */
export function daysOf(period: Period, today: string): string[] {
  if (period === 'week') {
    const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7))
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  }
  const [year, month] = today.split('-').map(Number)
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from({ length }, (_, i) => addDays(`${today.slice(0, 7)}-01`, i))
}

export const totalsByDay = (sessions: Session[], days: string[]) =>
  days.map((date) => {
    const own = sessions.filter((session) => session.date === date)
    return {
      date,
      pages: own.reduce((sum, session) => sum + session.pages, 0),
      minutes: own.reduce((sum, session) => sum + session.minutes, 0),
    }
  })

export function setShelf(tracker: Tracker, bookId: string, shelf: ShelfId | null): Tracker {
  const others = without(tracker.shelves, bookId)
  return { ...tracker, shelves: shelf ? { ...others, [bookId]: shelf } : others }
}

export type SessionErrors = Partial<Record<'bookId' | 'date' | 'pages' | 'minutes', string>>

const isWhole = (value: number, max: number) => Number.isInteger(value) && value >= 0 && value <= max
/** Also refuses days that do not exist, which Date would move to the next month. */
const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && addDays(value, 0) === value

export function validateSession(session: Omit<Session, 'id'>, today: string): SessionErrors {
  const errors: SessionErrors = {}
  if (!findBook(session.bookId)) errors.bookId = 'Chọn cuốn bạn vừa đọc.'
  if (!isDay(session.date)) errors.date = 'Chọn ngày đọc.'
  else if (session.date > today) errors.date = 'Ngày đọc không thể ở tương lai.'
  if (!isWhole(session.pages, MAX_PAGES)) errors.pages = 'Nhập số trang nguyên, từ 0 đến 2.000.'
  if (!isWhole(session.minutes, MAX_MINUTES)) errors.minutes = 'Nhập số phút nguyên, từ 0 đến 1.440.'
  if (!errors.pages && !errors.minutes && session.pages + session.minutes === 0) {
    errors.pages = 'Nhập số trang hoặc số phút.'
  }
  return errors
}

/** Takes a removed entry back. The shelves stay as they are. */
export const restoreSession = (tracker: Tracker, session: Session): Tracker => ({
  ...tracker,
  sessions: [session, ...tracker.sessions].sort((a, b) => b.date.localeCompare(a.date)),
})

/** Reading a book that is not finished puts it on the "Đang đọc" shelf. */
export function addSession(tracker: Tracker, session: Session): Tracker {
  const next = restoreSession(tracker, session)
  return tracker.shelves[session.bookId] === 'done' ? next : setShelf(next, session.bookId, 'reading')
}

export const removeSession = (tracker: Tracker, id: string): Tracker => ({
  ...tracker,
  sessions: tracker.sessions.filter((session) => session.id !== id),
})

/** Goals outside the allowed range are pulled into it. */
export const setGoals = (tracker: Tracker, goals: Tracker['goals']): Tracker => {
  const clean = (value: number) => Math.min(MAX_GOAL, Math.max(0, Math.floor(value) || 0))
  return { ...tracker, goals: { week: clean(goals.week), month: clean(goals.month) } }
}

const isSession = (value: unknown) =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.bookId === 'string' &&
  typeof value.date === 'string' &&
  isDay(value.date) &&
  isWhole(value.pages as number, MAX_PAGES) &&
  isWhole(value.minutes as number, MAX_MINUTES)

/** Unknown books are kept: the catalogue may not have arrived yet. */
export const isTracker = (value: unknown): value is Tracker =>
  isRecord(value) &&
  isRecord(value.shelves) &&
  Object.values(value.shelves).every((id) => shelves.some((shelf) => shelf.id === id)) &&
  Array.isArray(value.sessions) &&
  value.sessions.every(isSession) &&
  isRecord(value.goals) &&
  [value.goals.week, value.goals.month].every((goal) => isWhole(goal as number, MAX_GOAL))

/** Damaged data reads as an empty notebook. */
export function toTracker(value: unknown): Tracker {
  if (!isTracker(value)) return emptyTracker
  const { goals, sessions, shelves: placed } = value
  return { goals, sessions, shelves: placed }
}

/** Each entry, each book on a shelf and each goal. */
export const trackerParts = ({ shelves: placed, sessions, goals }: Tracker): Parts => ({
  ...Object.fromEntries(Object.entries(placed).map(([id, shelf]) => [`shelf/${id}`, shelf])),
  ...Object.fromEntries(sessions.map((session) => [`session/${session.id}`, session])),
  ...(goals.week > 0 && { 'goal/week': goals.week }),
  ...(goals.month > 0 && { 'goal/month': goals.month }),
})

export function trackerOf(parts: Parts): Tracker {
  const under = (start: string) => Object.entries(parts).filter(([key]) => key.startsWith(start))
  return {
    shelves: Object.fromEntries(under('shelf/').map(([key, shelf]) => [key.slice('shelf/'.length), shelf as ShelfId])),
    sessions: under('session/')
      .map(([, session]) => session as Session)
      .sort((a, b) => b.date.localeCompare(a.date)),
    goals: { week: (parts['goal/week'] as number | undefined) ?? 0, month: (parts['goal/month'] as number | undefined) ?? 0 },
  }
}

export const TRACKER_KEY = 'bookworld:tracker:v1'
const record = accountRecord(TRACKER_KEY)

export const readTrackers = record.read
export const onTrackersChanged = record.watch
export const trackerIn = (raw: string | null, accountId: string | null) =>
  accountId ? toTracker(parseRecord(raw)[accountId]) : emptyTracker
export const loadTracker = (accountId: string) => trackerIn(readTrackers(), accountId)

/** Null removes the browser copy. */
export const saveTracker = (accountId: string, tracker: Tracker | null) => record.save(accountId, tracker)
