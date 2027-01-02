import { Link } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { bookPrice } from '../../services/flashSale'
import { availableCopies } from '../../services/orders'
import { formatPrice } from '../../services/pricing'
import { coverTransition } from '../../services/covers'
import type { Book } from '../../types'
import { BookCover } from './BookCover'
import { OldPrice } from './BookPrice'
import { FavoriteButton } from './FavoriteButton'

export function BookCard({ book, headingLevel: Heading = 'h2' }: { book: Book; headingLevel?: 'h2' | 'h3' }) {
  const { state } = useShop()
  const soldOut = availableCopies(state, book.id) === 0
  const price = bookPrice(state, book)
  const isDeal = price < book.price

  return (
    <article className="relative">
      <Link to={`/store/${book.id}`} viewTransition className="group block">
        <div style={coverTransition(book.id)} className={`cover-frame transition-transform duration-200 motion-safe:group-hover:-translate-y-1.5 ${soldOut ? 'opacity-60' : ''}`}>
          <BookCover book={book} />
        </div>
        <Heading className="mt-4 text-lg line-clamp-3 leading-snug font-bold break-words group-hover:underline">{book.title}</Heading>
        {book.author && <p className="line-clamp-2 text-sm break-words text-(--secondary)">{book.author}</p>}
        {/* As high as the button beside it, which must not be inside the link. */}
        <p className="mt-1 flex min-h-11 flex-wrap content-center gap-x-2 pr-11 font-medium">
          <span className={isDeal ? 'font-extrabold' : ''}>{formatPrice(price)}</span>
          {soldOut && <span className="font-bold">{book.hidden ? 'Không còn bán' : 'Hết hàng'}</span>}
        </p>
        {isDeal && (
          // Where there is no room for both, the percentage goes out of sight and the price stays.
          <p className="flex h-6 flex-wrap overflow-hidden text-sm leading-6">
            <OldPrice price={price} normal={book.price} />
          </p>
        )}
      </Link>
      {/* Beside the price, above the line with the old one. The heart itself, not the button around it, ends where the
          cover ends. */}
      <div className={`absolute -right-2.5 ${isDeal ? 'bottom-6' : 'bottom-0'}`}>
        <FavoriteButton book={book} />
      </div>
    </article>
  )
}
