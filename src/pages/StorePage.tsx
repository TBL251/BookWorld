import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { useShop } from '../context/shop'
import { books, categories, moods } from '../data/books'
import { priceRanges, searchBooks } from '../services/books'
import { availableCopies } from '../services/orders'

const sorts = [
  { id: 'ten', name: 'Tên A–Z' },
  { id: 'gia-tang', name: 'Giá thấp trước' },
  { id: 'gia-giam', name: 'Giá cao trước' },
]

export function StorePage() {
  const { state } = useShop()
  const [params, setParams] = useSearchParams()
  const searchRef = useRef<HTMLInputElement>(null)
  const query = params.get('q') ?? ''
  const mood = params.get('mood')

  const result = searchBooks(
    {
      query,
      mood,
      category: params.get('category'),
      price: params.get('price'),
      sort: params.get('sort'),
      onlyAvailable: params.has('con-hang'),
    },
    (book) => availableCopies(state, book.id),
  )

  const setFilter = (name: string, value: string) =>
    setParams(
      (current) => {
        if (value) current.set(name, value)
        else current.delete(name)
        return current
      },
      { replace: true, preventScrollReset: true },
    )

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

  return (
    <section className="container-page pt-10 pb-24">
      <title>Cửa hàng | BookWorld</title>
      <meta name="description" content="Tìm sách theo tên, tác giả, tâm trạng, thể loại và giá." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Cửa hàng
      </h1>

      <p className="mt-3">
        Chưa biết tìm gì?{' '}
        <Link to="/assistant" className="font-bold underline underline-offset-4">
          Tả bằng một câu cho trợ lý
        </Link>
      </p>

      <div role="group" aria-label="Lọc theo tâm trạng" className="mt-6 flex flex-wrap gap-x-7 gap-y-1 text-xl font-bold">
        {moods.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={mood === id} className="min-h-11 hover:underline" onClick={() => setFilter('mood', mood === id ? '' : id)}>
            <span className={mood === id ? 'highlight-mark px-1' : 'px-1'}>{name}</span>
          </button>
        ))}
      </div>

      <search className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <label className="text-sm font-medium">
          Tìm theo tên hoặc tác giả
          <input
            ref={searchRef}
            type="search"
            defaultValue={query}
            autoComplete="off"
            className="field mt-1 text-base"
            onChange={(event) => setFilter('q', event.target.value)}
          />
        </label>
        {select('category', 'Thể loại', 'Tất cả thể loại', categories.filter(({ id }) => books.some((book) => book.category === id)))}
        {select('price', 'Giá', 'Mọi mức giá', priceRanges)}
        {select('sort', 'Sắp xếp', 'BookWorld chọn', sorts)}
      </search>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8">
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 accent-ink"
            checked={params.has('con-hang')}
            onChange={(event) => setFilter('con-hang', event.target.checked ? '1' : '')}
          />
          Chỉ sách còn hàng
        </label>
        <p role="status" className="text-muted">
          {result.length} cuốn
        </p>
      </div>

      {result.length > 0 ? (
        <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10">
          {result.map((book) => (
            <li key={book.id}>
              <BookCard book={book} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-12">
          <h2 className="text-2xl font-bold">Không có cuốn nào khớp</h2>
          <p className="mt-2 text-muted">Thử từ khóa ngắn hơn, hoặc bỏ bớt điều kiện lọc.</p>
          <button type="button" className="text-link mt-2" onClick={() => setParams({}, { replace: true, preventScrollReset: true })}>
            Xóa bộ lọc
          </button>
        </div>
      )}
    </section>
  )
}
