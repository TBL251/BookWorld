import { useTracker } from '../../hooks/useTracker'
import { setShelf, shelves, type ShelfId } from '../../services/tracker'
import type { Book } from '../../types'

export function ShelfSelect({ book, className = '' }: { book: Book; className?: string }) {
  const { tracker, change } = useTracker()
  const shelf = tracker.shelves[book.id]

  return (
    <label className={`block text-sm font-medium ${className}`}>
      Kệ trong sổ đọc<span className="sr-only"> của {book.title}</span>
      <select
        className="field mt-1 text-base"
        value={shelf ?? ''}
        onChange={(event) => change((current) => setShelf(current, book.id, (event.target.value as ShelfId) || null))}
      >
        <option value="">{shelf ? 'Bỏ khỏi kệ' : 'Chưa xếp kệ'}</option>
        {shelves.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
