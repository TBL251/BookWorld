import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { catalogue } from '../../data/books'
import { callAdmin } from '../../services/admin'
import { normalizeText } from '../../services/books'
import { formatPrice } from '../../services/pricing'
import type { Book } from '../../types'
import { BookCover } from '../book/BookCover'
import { Dialog } from '../ui/Dialog'
import { BookForm } from './BookForm'

const filters = [
  { id: 'tat-ca', name: 'Tất cả', fits: () => true },
  { id: 'sap-het', name: 'Sắp hết (còn 1 đến 3)', fits: (left: number, hidden?: true) => !hidden && left >= 1 && left <= 3 },
  { id: 'het-hang', name: 'Hết hàng', fits: (left: number, hidden?: true) => !hidden && left === 0 },
  { id: 'dang-an', name: 'Đang ẩn', fits: (_: number, hidden?: true) => Boolean(hidden) },
]

export function AdminBooks() {
  const { state, refresh } = useShop()
  const [params] = useSearchParams()
  // The overview leads to one book.
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [filter, setFilter] = useState(filters[0])
  const [editing, setEditing] = useState<{ book: Book | null } | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const wanted = normalizeText(query)
  const leftOf = (book: Book) => book.stock - (state.sold[book.id] ?? 0)
  const books = catalogue.filter((book) => normalizeText(`${book.title} ${book.author}`).includes(wanted) && filter.fits(leftOf(book), book.hidden))

  const run = async (name: 'admin_add_stock' | 'admin_save_book', args: Record<string, unknown>, message: string) => {
    setError('')
    setStatus('')
    const result = await callAdmin(name, args)
    if (result.error !== null) {
      setError(result.error)
      return
    }
    await refresh()
    setStatus(message)
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <label className="min-w-60 flex-1 font-medium sm:max-w-96">
          Tìm sách
          <input type="search" className="field mt-1" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="min-w-48 flex-1 font-medium sm:max-w-64">
          Lọc sách
          <select className="field mt-1" value={filter.id} onChange={(event) => setFilter(filters.find(({ id }) => id === event.target.value)!)}>
            {filters.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button" onClick={() => setEditing({ book: null })}>
          <span className="bw-fold">Thêm sách</span>
        </button>
      </div>
      <p className="mt-3 text-muted">Ô số cạnh mỗi cuốn là số cuốn nhập thêm. Nhập số âm để giảm kho.</p>
      <p role="status" className="min-h-6 font-medium">
        {status}
      </p>
      <p role="alert" className="font-medium text-error empty:hidden">
        {error}
      </p>

      {books.length === 0 && <p className="mt-4 text-lg">Không có sách nào khớp.</p>}
      <ul className="mt-2 border-t-2 border-ink">
        {books.map((book) => {
          const sold = state.sold[book.id] ?? 0
          const left = leftOf(book)
          const { hidden, ...rest } = book
          return (
            <li key={book.id} className="border-b border-ink/15 py-4">
              <article aria-label={book.title} className="grid grid-cols-[3.5rem_1fr] gap-x-5 gap-y-3 md:grid-cols-[3.5rem_1.6fr_1fr_auto] md:items-center">
                <div className={`cover-frame ${hidden ? 'opacity-50' : ''}`}>
                  <BookCover book={book} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold break-words">
                    {book.title}
                    {hidden && <span className="ml-2 font-medium text-muted">(đang ẩn)</span>}
                  </h2>
                  <p className="text-sm text-muted">{book.author}</p>
                  <p className="font-medium">{formatPrice(book.price)}</p>
                </div>
                <p className="col-start-2 md:col-start-auto">
                  <strong className={left === 0 ? 'text-error' : ''}>{left === 0 ? 'Hết hàng' : `Còn ${left}`}</strong>
                  <br />
                  <span className="text-sm text-muted">
                    Đã nhập {book.stock}, giữ và bán {sold}
                  </span>
                </p>
                <div className="col-start-2 flex flex-wrap items-center gap-x-2 sm:gap-x-5 md:col-start-auto">
                  <StockForm book={book} onChange={(change) => run('admin_add_stock', { p_book_id: book.id, p_change: change }, `Đã ${change > 0 ? 'nhập thêm' : 'giảm'} ${Math.abs(change)} cuốn ${book.title}.`)} />
                  <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Sửa ${book.title}`} onClick={() => setEditing({ book })}>
                    Sửa
                  </button>
                  <button
                    type="button"
                    className="min-h-11 min-w-11 font-medium underline underline-offset-4"
                    aria-label={`${hidden ? 'Bán lại' : 'Ẩn'} ${book.title}`}
                    onClick={() =>
                      void run(
                        'admin_save_book',
                        { p_book: { ...rest, fictional: Boolean(book.fictional), isActive: Boolean(hidden) }, p_is_new: false },
                        hidden ? `${book.title} đã bán lại.` : `Đã ẩn ${book.title} khỏi cửa hàng.`,
                      )
                    }
                  >
                    {hidden ? 'Bán lại' : 'Ẩn'}
                  </button>
                </div>
              </article>
            </li>
          )
        })}
      </ul>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} labelledBy="book-form-title" className="drawer wide-drawer">
        {editing && (
          <BookForm
            key={editing.book?.id ?? 'new'}
            book={editing.book}
            onClose={() => setEditing(null)}
            onSaved={async (message) => {
              setEditing(null)
              setError('')
              await refresh()
              setStatus(message)
            }}
          />
        )}
      </Dialog>
    </>
  )
}

function StockForm({ book, onChange }: { book: Book; onChange: (change: number) => Promise<void> }) {
  const [text, setText] = useState('5')
  const change = Number(text)

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (Number.isInteger(change) && change !== 0) void onChange(change)
      }}
    >
      <label>
        <span className="sr-only">Số cuốn nhập thêm cho {book.title}, số âm để giảm</span>
        <input type="number" step="1" className="field w-16 sm:w-20" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <button type="submit" className="min-h-12 border-[1.5px] border-ink px-4 font-bold hover:bg-white" aria-label={`Đổi kho ${book.title}`}>
        {change < 0 ? 'Giảm' : 'Nhập'}
      </button>
    </form>
  )
}
