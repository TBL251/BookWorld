import type { Book } from '../../types'
import './BookCover.css'

/** Drawn from data. Decorative: title and author always appear as text next to it. */
export function BookCover({ book }: { book: Book }) {
  const { background, foreground, layout } = book.cover
  const longestWord = Math.max(...book.title.split(' ').map((word) => word.length))
  const size = Math.min(26, 74 / (longestWord * 0.62), 150 / Math.sqrt(book.title.length * 9))

  return (
    <div
      aria-hidden="true"
      className={`book-cover-art bw-fold layout-${layout}`}
      style={{ background, color: foreground }}
    >
      <span className="cover-shape" />
      <span className="cover-title" style={{ fontSize: `${size}cqw` }}>
        {book.title}
      </span>
      <span className="cover-author">{book.author}</span>
    </div>
  )
}
