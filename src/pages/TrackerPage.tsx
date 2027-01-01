import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PagesChart } from '../components/tracker/PagesChart'
import { SessionForm } from '../components/tracker/SessionForm'
import { ShelfForm } from '../components/tracker/ShelfForm'
import { ShelfSelect } from '../components/tracker/ShelfSelect'
import { useShop } from '../context/shop'
import { catalogue, findBook } from '../data/books'
import { useBriefly } from '../hooks/useBriefly'
import { useSaved } from '../hooks/useSaved'
import { useTracker } from '../hooks/useTracker'
import { isRemote } from '../lib/supabase'
import { formatDate } from '../services/accounts'
import { formatNumber } from '../services/pricing'
import {
  dayOf,
  daysOf,
  MAX_GOAL,
  removeSession,
  restoreSession,
  setGoals,
  shelves,
  totalsByDay,
  type Period,
  type Session,
} from '../services/tracker'

const periods: { id: Period; name: string }[] = [
  { id: 'week', name: 'Tuần này' },
  { id: 'month', name: 'Tháng này' },
]
const RECENT = 8
/** What a guest sees: a week that nobody has read. */
const example = daysOf('week', '2026-12-21').map((date, index) => ({ date, pages: [25, 0, 40, 18, 32, 60, 45][index], minutes: [30, 0, 50, 25, 40, 75, 55][index] }))

export function TrackerPage() {
  const { state, status } = useShop()

  return (
    <section className="container-page pt-8 pb-24">
      <title>Sổ đọc | BookWorld</title>
      <meta name="description" content="Xếp sách lên kệ, ghi lại mỗi lần đọc và theo dõi mục tiêu tuần, tháng." />
      <h1 tabIndex={-1} className="text-display">
        Sổ <em className="serif">đọc</em>
      </h1>
      {status === 'loading' ? (
        <p className="mt-4">Đang tải…</p>
      ) : state.account ? (
        <Notebook />
      ) : (
        <>
          <p className="mt-4 max-w-[40.6em] text-lg">
            Xếp sách lên ba kệ, ghi lại mỗi lần đọc và xem mình có theo kịp mục tiêu không.
          </p>
          <Link to="/account" className="button mt-6">
            <span className="bw-fold">{isRemote ? 'Đăng nhập để mở sổ' : 'Chọn tài khoản demo'}</span>
          </Link>
          <h2 className="mt-14 mb-16 text-2xl font-extrabold tracking-tight">Ví dụ: số trang mỗi ngày trong một tuần</h2>
          <div className="max-w-3xl">
            <PagesChart days={example} today="" />
          </div>
        </>
      )}
    </section>
  )
}

function Notebook() {
  const { tracker, change } = useTracker()
  const [period, setPeriod] = useState<Period>('week')
  const [saved, report] = useSaved()
  const today = dayOf(new Date())
  const days = totalsByDay(tracker.sessions, daysOf(period, today))
  const pages = days.reduce((sum, day) => sum + day.pages, 0)
  const minutes = days.reduce((sum, day) => sum + day.minutes, 0)
  const goal = tracker.goals[period]
  const remaining = goal - pages

  return (
    <>
      <div className="mt-6 grid gap-x-16 gap-y-14 lg:grid-cols-[1.5fr_1fr]">
        <div>
          {/* Above the huge number, whose letter box reaches up over these buttons. */}
          <div role="group" aria-label="Khoảng thời gian" className="relative z-10 flex gap-6 text-xl font-bold">
            {periods.map(({ id, name }) => (
              <button key={id} type="button" aria-pressed={period === id} className="min-h-11 hover:underline" onClick={() => setPeriod(id)}>
                <span className={`px-1 ${period === id ? 'highlight-mark' : ''}`}>{name}</span>
              </button>
            ))}
          </div>

          <p className="mt-2 text-3xl font-extrabold tracking-tight">
            <span className="tracker-number">{formatNumber(pages)}</span> trang
            {goal > 0 && <span className="text-2xl font-bold tracking-normal text-muted"> trên {formatNumber(goal)}</span>}
          </p>
          <p className="text-lg text-muted">
            {formatNumber(minutes)} phút đọc.{' '}
            {goal > 0 && (remaining > 0 ? `Còn ${formatNumber(remaining)} trang nữa là đạt mục tiêu.` : 'Đã đạt mục tiêu.')}
          </p>
          {goal > 0 && (
            <div
              role="progressbar"
              aria-label="Tiến độ mục tiêu"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, Math.round((pages / goal) * 100))}
              className="mt-4 h-4 border-[1.5px] border-ink bg-white"
            >
              <div className="h-full bg-highlight" style={{ width: `${Math.min(100, (pages / goal) * 100)}%` }} />
            </div>
          )}

          <h2 className="mt-12 mb-16 text-2xl font-extrabold tracking-tight">Số trang mỗi ngày</h2>
          <PagesChart days={days} today={today} />
        </div>

        <div>
          <SessionForm today={today} />
          <fieldset className="mt-10 border-t-2 border-ink pt-6">
            <legend className="sr-only">Mục tiêu</legend>
            <h2 className="text-2xl font-extrabold tracking-tight">Mục tiêu</h2>
            <div className="mt-4 grid grid-cols-2 gap-4">
              {(['week', 'month'] as const).map((id) => (
                <label key={id} className="font-medium">
                  {id === 'week' ? 'Trang mỗi tuần' : 'Trang mỗi tháng'}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX_GOAL}
                    className="field mt-1"
                    value={tracker.goals[id] || ''}
                    placeholder="Chưa đặt"
                    onChange={(event) =>
                      report(change((current) => setGoals(current, { ...current.goals, [id]: Number(event.target.value) })))
                    }
                  />
                </label>
              ))}
            </div>
            <p role="status" className="mt-2 min-h-6 font-medium">
              {saved}
            </p>
          </fieldset>
        </div>
      </div>

      <h2 className="mt-20 text-section font-extrabold tracking-[-0.03em]">
        Ba <em className="serif">kệ sách</em>
      </h2>
      <ShelfForm />
      <div className="mt-6 grid gap-x-10 gap-y-12 md:grid-cols-3">
        {shelves.map((shelf) => {
          const onShelf = catalogue.filter((book) => tracker.shelves[book.id] === shelf.id)
          return (
            <div key={shelf.id} className="border-t-2 border-ink pt-3">
              <h3 className="text-xl font-bold">
                {shelf.name} <span className="font-normal text-muted">{onShelf.length}</span>
              </h3>
              {onShelf.length === 0 ? (
                <p className="mt-3 text-muted">
                  Kệ đang trống.{' '}
                  {shelf.id === 'want' && (
                    <Link to="/store" className="font-bold text-ink underline underline-offset-4">
                      Tìm sách để thêm
                    </Link>
                  )}
                </p>
              ) : (
                <ul className="divide-y divide-ink/15">
                  {onShelf.map((book) => (
                    <li key={book.id} className="py-4">
                      <Link to={`/store/${book.id}`} className="font-bold hover:underline">
                        {book.title}
                      </Link>
                      <p className="text-sm text-muted">{book.author}</p>
                      <ShelfSelect book={book} className="mt-2" />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>

      <h2 className="mt-20 text-section font-extrabold tracking-[-0.03em]">
        Các lần đọc <em className="serif">gần đây</em>
      </h2>
      <SessionList sessions={tracker.sessions} change={change} />
    </>
  )
}

function SessionList({ sessions, change }: { sessions: Session[]; change: ReturnType<typeof useTracker>['change'] }) {
  const [showAll, setShowAll] = useState(false)
  /** Its line stays for a moment, to take it back. */
  const [removed, showRemoved] = useBriefly<{ session: Session; index: number }>(8000)
  const rows = removed ? [...sessions.slice(0, removed.index), removed.session, ...sessions.slice(removed.index)] : sessions
  if (rows.length === 0) return <p className="mt-4 text-muted">Chưa ghi lần đọc nào.</p>

  return (
    <>
      <ul className="mt-4 max-w-3xl divide-y divide-ink/15 border-t-2 border-ink">
        {(showAll ? rows : rows.slice(0, RECENT)).map((session) => {
          const title = findBook(session.bookId)?.title ?? 'Sách không còn trong danh mục'
          if (session === removed?.session) {
            return (
              <li key="removed" className="flex flex-wrap items-center gap-x-6 py-2">
                <span>
                  Đã xóa lần đọc <strong>{title}</strong>.
                </span>
                <button
                  type="button"
                  autoFocus
                  className="min-h-11 font-bold underline underline-offset-4"
                  aria-label={`Hoàn tác xóa lần đọc ${title}`}
                  onClick={() => {
                    showRemoved(null)
                    change((current) => restoreSession(current, session))
                  }}
                >
                  Hoàn tác
                </button>
              </li>
            )
          }
          return (
            <li key={session.id} className="flex flex-wrap items-center gap-x-6 py-2">
              <span className="min-w-40 flex-1 font-bold">{title}</span>
              <span className="text-muted">{formatDate(session.date)}</span>
              <span className="tabular-nums">
                {formatNumber(session.pages)} trang, {formatNumber(session.minutes)} phút
              </span>
              <button
                type="button"
                className="min-h-11 min-w-11 font-medium underline underline-offset-4"
                aria-label={`Xóa lần đọc ${title} ngày ${formatDate(session.date)}`}
                onClick={() => {
                  if (change((current) => removeSession(current, session.id))) showRemoved({ session, index: sessions.indexOf(session) })
                }}
              >
                Xóa
              </button>
            </li>
          )
        })}
      </ul>
      {sessions.length > RECENT && !showAll && (
        <button type="button" className="text-link mt-2" onClick={() => setShowAll(true)}>
          Xem cả {sessions.length} lần đọc
        </button>
      )}
    </>
  )
}
