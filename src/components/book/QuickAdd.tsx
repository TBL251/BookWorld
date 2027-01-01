import { useState } from 'react'
import { useShop } from '../../context/shop'
import { useRequireAccount } from '../../hooks/useRequireAccount'
import { availableCopies, mostInCart, quantityInCart } from '../../services/orders'
import type { Book } from '../../types'

/** Puts a book of a list into the cart, which stays closed, so that several can follow each other. Goes under the card. */
export function QuickAdd({ book }: { book: Book }) {
  const { state, setQuantity } = useShop()
  const requireAccount = useRequireAccount()
  const [pressed, setPressed] = useState(false)
  const inCart = quantityInCart(state, book.id)
  // Its room stays, so that the titles of a row are on one line.
  if (availableCopies(state, book.id) === 0) return <div className="h-11" />
  const label = inCart > 0 ? `Trong giỏ: ${inCart}` : 'Thêm vào giỏ'

  return (
    <>
      <button
        type="button"
        className="text-link disabled:text-(--secondary) disabled:no-underline"
        aria-label={`${label}, ${inCart > 0 ? 'thêm một cuốn ' : ''}${book.title}`}
        disabled={inCart >= mostInCart(state, book.id)}
        onClick={() => {
          setPressed(true)
          requireAccount('để thêm sách vào giỏ', (current) => setQuantity(book.id, quantityInCart(current, book.id) + 1), { guests: true })
        }}
      >
        {label}
      </button>
      {/* Only after a press: otherwise every book of the cart would be read out when the page opens. */}
      <span aria-live="polite" className="sr-only">
        {pressed && inCart > 0 && `Giỏ có ${inCart} cuốn ${book.title}.`}
      </span>
    </>
  )
}
