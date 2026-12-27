import { Minus, Plus } from 'lucide-react'
import { useShop } from '../../context/shop'
import { availableCopies } from '../../services/orders'
import type { Book } from '../../types'

export function QuantityControl({ book, quantity }: { book: Book; quantity: number }) {
  const { state, setQuantity } = useShop()
  const button = 'grid size-11 place-items-center disabled:opacity-35'

  return (
    <div className="inline-flex items-center border-[1.5px] border-ink bg-white">
      <button type="button" className={button} aria-label={`Bớt một cuốn ${book.title}`} onClick={() => setQuantity(book.id, quantity - 1)}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <span className="min-w-8 text-center font-bold tabular-nums">{quantity}</span>
      <button
        type="button"
        className={button}
        aria-label={`Thêm một cuốn ${book.title}`}
        disabled={quantity >= availableCopies(state, book.id)}
        onClick={() => setQuantity(book.id, quantity + 1)}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  )
}
