import { Link } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { availableCopies } from '../../services/orders'
import { formatPrice } from '../../services/pricing'
import { coverTransition } from '../../services/covers'
import type { Book } from '../../types'
import { BookCover } from './BookCover'

export function BookCard({ book, headingLevel: Heading = 'h2' }: { book: Book; headingLevel?: 'h2' | 'h3' }) {
  const soldOut = availableCopies(useShop().state, book.id) === 0

  return (
    <article>
      <Link to={`/store/${book.id}`} viewTransition className="group block">
        <div style={coverTransition(book.id)} className={`cover-frame transition-transform duration-200 motion-safe:group-hover:-translate-y-1.5 ${soldOut ? 'opacity-60' : ''}`}>
          <BookCover book={book} />
        </div>
        <Heading className="mt-4 text-lg leading-snug font-bold group-hover:underline">{book.title}</Heading>
        <p className="text-sm text-(--secondary)">{book.author}</p>
        <p className="mt-1 font-medium">
          {formatPrice(book.price)}
          {soldOut && <span className="ml-2 font-bold">Hết hàng</span>}
        </p>
      </Link>
    </article>
  )
}
