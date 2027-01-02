import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { QuickAdd } from '../components/book/QuickAdd'
import { useShop } from '../context/shop'
import { books } from '../data/books'
import { useCategories, useMoods } from '../hooks/useStorefront'
import { priceRanges, searchBooks } from '../services/books'
import { bookPrice } from '../services/flashSale'
import { availableCopies } from '../services/orders'
import './StorePage.css'
import './StorePage.phone.css'

/** More genres than that stay folded away on a wide screen. A phone has them in one line to swipe. */
const MOST_GENRES = 10

const sorts = [
  { id: 'ten', name: 'Tên A–Z' },
  { id: 'gia-tang', name: 'Giá thấp trước' },
  { id: 'gia-giam', name: 'Giá cao trước' },
]

export function StorePage() {
  const { state } = useShop()
  const categories = useCategories()
  const moods = useMoods()
  const [allGenres, setAllGenres] = useState(false)
  const [params, setParams] = useSearchParams()
  const searchRef = useRef<HTMLInputElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const query = params.get('q') ?? ''
  const mood = params.get('mood')
  const category = params.get('category')

  const result = searchBooks(
    {
      query,
      mood,
      category,
      price: params.get('price'),
      sort: params.get('sort'),
      onlyAvailable: params.has('con-hang'),
    },
    (book) => availableCopies(state, book.id),
    (book) => bookPrice(state, book),
  )

  const filled = categories.filter(({ id }) => books.some((book) => book.category === id))

  // Nothing fits: other books of the chosen mood or category, or else the first on the shelf.
  const near = books.filter((book) => availableCopies(state, book.id) > 0)
  const alike = near.filter((book) => book.mood === mood || book.category === category)
  const suggested = (alike.length > 0 ? alike : near).slice(0, 4)

  /** Buttons let the covers slide to their new places. Not while typing: every letter would have to wait for it. */
  const setFilter = (name: string, value: string, viewTransition = true) => {
    // From the address, not from `params`: on a slow phone the next choice comes before the last one is drawn.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    // flushSync, because otherwise the router puts a choice in a queue that the end of the previous transition empties.
    setParams(next, { replace: true, preventScrollReset: true, viewTransition, flushSync: viewTransition })
  }

  // The field is uncontrolled so Vietnamese input methods are never interrupted by a URL update.
  useEffect(() => {
    const input = searchRef.current!
    if (document.activeElement !== input) input.value = query
  }, [query])

  const select = (name: string, label: string, all: string, options: readonly { id: string; name: string }[]) => (
    <label className="text-sm font-medium">
      {label}
      <select className="field mt-1 text-base" value={params.get(name) ?? ''} onChange={(event) => setFilter(name, event.target.value)}>
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  )

  /** One choice at a time; choosing it again takes it back. */
  const strip = (name: string, label: string, chosen: string | null, options: readonly { id: string; name: string }[], className: string, most = Infinity) => (
    <div role="group" aria-label={label} className={`store-strip ${className}`}>
      {options.map((option, index) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={chosen === option.id}
          className={`min-h-11 min-w-11 shrink-0 hover:underline ${index >= most && chosen !== option.id ? 'md:hidden' : ''}`}
          onClick={() => setFilter(name, chosen === option.id ? '' : option.id)}
        >
          <span className={`px-1 ${chosen === option.id ? 'highlight-mark' : ''}`}>{option.name}</span>
        </button>
      ))}
      {options.length > MOST_GENRES && name === 'category' && (
        <button type="button" aria-expanded={allGenres} className="hidden min-h-11 font-bold underline underline-offset-4 md:block" onClick={() => setAllGenres(!allGenres)}>
          {allGenres ? 'Thu gọn' : `Xem thêm ${options.slice(most).filter(({ id }) => id !== chosen).length} thể loại`}
        </button>
      )}
    </div>
  )

  return (
    <section className="container-page pt-6 pb-24 md:pt-8">
      <title>Cửa hàng | BookWorld</title>
      <meta name="description" content="Tìm sách theo tên, tác giả, tâm trạng, thể loại và giá." />
      <search className="store-head">
        <h1 ref={headingRef} tabIndex={-1} className="text-display">
          Cửa <em className="serif">hàng</em>
        </h1>
        <label className="block text-sm font-medium">
          Tìm theo tên, tác giả hoặc thể loại
          <input
            id="tim"
            ref={searchRef}
            type="search"
            defaultValue={query}
            autoComplete="off"
            className="store-search"
            onChange={(event) => setFilter('q', event.target.value, false)}
          />
        </label>
      </search>
      <div className="mt-4 grid items-end gap-x-10 gap-y-4 md:mt-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          {strip('mood', 'Lọc theo tâm trạng', mood, moods, 'text-2xl font-extrabold tracking-tight')}
          {strip(
            'category',
            'Lọc theo thể loại',
            category,
            filled,
            'text-lg font-medium',
            allGenres ? undefined : MOST_GENRES,
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-5 md:grid-cols-[10.5rem_11rem]">
          {select('price', 'Giá', 'Mọi mức giá', priceRanges)}
          {select('sort', 'Sắp xếp', 'Gợi ý', sorts)}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-8">
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 accent-ink"
            checked={params.has('con-hang')}
            onChange={(event) => setFilter('con-hang', event.target.checked ? '1' : '')}
          />
          Chỉ sách còn hàng
        </label>
        {params.toString() !== '' && (
          <button
            type="button"
            className="text-link mr-auto"
            onClick={() => {
              setParams({}, { replace: true, preventScrollReset: true, viewTransition: true })
              // This button goes, and the keyboard would start again at the top.
              headingRef.current!.focus({ preventScroll: true })
            }}
          >
            Xóa bộ lọc
          </button>
        )}
        <p role="status" className="text-lg font-bold tabular-nums">
          {result.length} cuốn
        </p>
      </div>

      {result.length > 0 ? (
        <ul className="store-grid">
          {result.map((book) => (
            <li key={book.id}>
              <BookCard book={book} />
              <QuickAdd book={book} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-12">
          <h2 className="text-2xl font-bold">Không có cuốn nào khớp</h2>
          <p className="mt-2 text-muted">Thử từ khóa ngắn hơn, hoặc bỏ bớt điều kiện lọc.</p>
          {suggested.length > 0 && (
            <>
              <h2 className="mt-12 text-2xl font-bold">Có thể bạn thích</h2>
              <ul className="store-grid">
                {suggested.map((book) => (
                  <li key={book.id}>
                    <BookCard book={book} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <p className="mt-16 text-lg">
        Chưa biết tìm gì?{' '}
        <Link to="/assistant" className="font-bold underline underline-offset-4">
          Tả bằng một câu cho trợ lý
        </Link>
      </p>
    </section>
  )
}
