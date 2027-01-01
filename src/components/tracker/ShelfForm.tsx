import { useState } from 'react'
import { catalogue, findBook } from '../../data/books'
import { useTracker } from '../../hooks/useTracker'
import { setShelf, shelves } from '../../services/tracker'

/** For books that are on no shelf yet. The others have their choice of shelf where they stand. */
export function ShelfForm() {
  const { tracker, change } = useTracker()
  const [missing, setMissing] = useState(false)
  const [status, setStatus] = useState('')
  const books = catalogue.filter((book) => !book.hidden && !tracker.shelves[book.id])

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const book = findBook(String(data.get('book')))
    const shelf = shelves.find(({ id }) => id === data.get('shelf'))!
    setMissing(!book)
    setStatus('')
    if (!book) event.currentTarget.querySelector('select')!.focus()
    else if (change((current) => setShelf(current, book.id, shelf.id))) setStatus(`Đã xếp ${book.title} lên kệ ${shelf.name}.`)
  }

  return (
    <form noValidate onSubmit={submit} className="mt-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="min-w-0 flex-[2_1_16rem] font-medium">
          Xếp cuốn
          <select name="book" defaultValue="" className="field mt-1" aria-invalid={missing || undefined} aria-describedby={missing ? 'shelf-book-error' : undefined}>
            <option value="">Chọn sách</option>
            {books.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 flex-[1_1_10rem] font-medium">
          Lên kệ
          <select name="shelf" className="field mt-1">
            {shelves.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="min-h-12 border-[1.5px] border-ink px-5 font-bold hover:bg-white">
          Xếp lên kệ
        </button>
      </div>
      {missing && (
        <p id="shelf-book-error" className="mt-1 text-sm font-medium text-error">
          Chọn một cuốn sách.
        </p>
      )}
      <p role="status" className="mt-2 min-h-6 font-medium">
        {status}
      </p>
    </form>
  )
}
