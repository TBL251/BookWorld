import { Link } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { availableCopies } from '../../services/orders'
import { formatPrice } from '../../services/pricing'
import { coverTransition } from '../../services/covers'
import type { Book } from '../../types'
import { BookCover } from './BookCover'
import { FavoriteButton } from './FavoriteButton'

export function BookCard({ book, headingLevel: Heading = 'h2' }: { book: Book; headingLevel?: 'h2' | 'h3' }) {
  const soldOut = availableCopies(useShop().state, book.id) === 0

  return (
    <article className="relative">
      <Link to={`/store/${book.id}`} viewTransition className="group block">
        <div style={coverTransition(book.id)} className={`cover-frame transition-transform duration-200 motion-safe:group-hover:-translate-y-1.5 ${soldOut ? 'opacity-60' : ''}`}>
          <BookCover book={book} />
        </div>
        <Heading className="mt-4 text-lg leading-snug font-bold group-hover:underline">{book.title}</Heading>
        <p className="text-sm text-(--secondary)">{book.author}</p>
        {/* As high as the button beside it, which must not be inside the link. */}
        <p className="mt-1 flex min-h-11 flex-wrap content-center gap-x-2 pr-11 font-medium">
          {formatPrice(book.price)}
          {soldOut && <span className="font-bold">{book.hidden ? 'Không còn bán' : 'Hết hàng'}</span>}
        </p>
      </Link>
      {/* The heart itself, not the button around it, ends where the cover ends. */}
      <div className="absolute -right-2.5 bottom-0">
        <FavoriteButton book={book} />
      </div>
    </article>
  )
}
