import { useState } from 'react'
import { useTracker } from '../../hooks/useTracker'
import { catalogue, findBook } from '../../data/books'
import { addSession, MAX_MINUTES, MAX_PAGES, validateSession, type SessionErrors } from '../../services/tracker'

export function SessionForm({ today }: { today: string }) {
  const { tracker, change } = useTracker()
  const [errors, setErrors] = useState<SessionErrors>({})
  const [status, setStatus] = useState('')
  const books = catalogue.filter((book) => !book.hidden || tracker.shelves[book.id])
  const isReading = (id: string) => tracker.shelves[id] === 'reading'
  const groups = [
    { label: 'Đang đọc', books: books.filter((book) => isReading(book.id)) },
    { label: 'Sách khác', books: books.filter((book) => !isReading(book.id)) },
  ].filter((group) => group.books.length > 0)

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const read = (name: string) => String(data.get(name) ?? '').trim()
    const session = {
      bookId: read('bookId'),
      date: read('date'),
      pages: Number(read('pages')),
      minutes: Number(read('minutes')),
    }
    const found = validateSession(session, today)
    setErrors(found)
    setStatus('')
    const [firstWrong] = Object.keys(found)
    if (firstWrong) {
      form.querySelector<HTMLElement>(`[name=${firstWrong}]`)!.focus()
      return
    }
    change((current) => addSession(current, { ...session, id: crypto.randomUUID() }))
    setStatus(`Đã ghi phiên đọc ${findBook(session.bookId)!.title}.`)
    for (const name of ['pages', 'minutes']) form.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = ''
  }

  const invalid = (name: keyof SessionErrors) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `session-${name}-error` : undefined,
  })
  const error = (name: keyof SessionErrors) =>
    errors[name] && (
      <p id={`session-${name}-error`} className="mt-1 text-sm font-medium text-error">
        {errors[name]}
      </p>
    )

  return (
    <form noValidate onSubmit={submit}>
      <h2 className="text-2xl font-extrabold tracking-tight">Ghi một lần đọc</h2>
      <label className="mt-4 block font-medium">
        Cuốn sách
        <select name="bookId" defaultValue="" className="field mt-1" {...invalid('bookId')}>
          <option value="">Chọn sách</option>
          {groups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {error('bookId')}
      <label className="mt-4 block font-medium">
        Ngày đọc
        <input name="date" type="date" defaultValue={today} max={today} className="field mt-1" {...invalid('date')} />
      </label>
      {error('date')}
      <div className="mt-4 grid grid-cols-2 items-start gap-4">
        <div>
          <label className="font-medium">
            Số trang
            <input name="pages" type="number" inputMode="numeric" min={0} max={MAX_PAGES} className="field mt-1" {...invalid('pages')} />
          </label>
          {error('pages')}
        </div>
        <div>
          <label className="font-medium">
            Số phút
            <input name="minutes" type="number" inputMode="numeric" min={0} max={MAX_MINUTES} className="field mt-1" {...invalid('minutes')} />
          </label>
          {error('minutes')}
        </div>
      </div>
      <button type="submit" className="button mt-6">
        <span className="bw-fold">Ghi vào sổ</span>
      </button>
      <p role="status" className="mt-2 min-h-6 font-medium">
        {status}
      </p>
    </form>
  )
}
