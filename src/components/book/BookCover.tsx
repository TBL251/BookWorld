import { useState } from 'react'
import { coverPictures } from '../../data/coverPictures'
import type { Book } from '../../types'
import './BookCover.css'

/** Decorative: title and author always appear as text next to it. A picture that fails gives way to the plain cover. */
export function BookCover({ book, firstScreen }: { book: Book; firstScreen?: boolean }) {
  const [failed, setFailed] = useState('')
  const picture = Object.hasOwn(coverPictures, book.id) ? coverPictures[book.id] : undefined
  const shown = picture?.src === failed ? undefined : picture
  const { background, foreground, layout } = book.cover
  const longestWord = Math.max(...book.title.split(' ').map((word) => word.length))
  const size = Math.min(26, 74 / (longestWord * 0.62), 150 / Math.sqrt(book.title.length * 9))

  return (
    <div
      aria-hidden="true"
      className={`book-cover-art bw-fold ${shown ? '' : `layout-${layout}`}`}
      style={{ background: shown?.background ?? background, color: shown?.color ?? foreground }}
    >
      {shown ? (
        <img
          src={shown.src}
          alt=""
          width={600}
          height={900}
          loading={firstScreen ? 'eager' : 'lazy'}
          decoding="async"
          className="cover-picture"
          onError={() => setFailed(shown.src)}
        />
      ) : (
        <span className="cover-shape" />
      )}
      <span className="cover-title" style={{ fontSize: `${size}cqw` }}>
        {book.title}
      </span>
      <span className="cover-author">{book.author}</span>
    </div>
  )
}
