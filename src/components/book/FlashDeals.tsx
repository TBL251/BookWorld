import { useShop } from '../../context/shop'
import { findBook } from '../../data/books'
import { dealNow, timeOf } from '../../services/flashSale'
import { availableCopies } from '../../services/orders'
import { formatPrice } from '../../services/pricing'
import type { Flash, FlashItem } from '../../types'
import { BookCard } from './BookCard'
import { QuickAdd } from './QuickAdd'

/** The books of a sale with their slots. `limit` shows only the first ones, which are the best deals. */
export function FlashDeals({ flash, limit, headingLevel }: { flash: Flash; limit?: number; headingLevel?: 'h2' | 'h3' }) {
  const deals = flash.items.slice(0, limit).flatMap((item) => {
    const book = findBook(item.bookId)
    return book ? [{ item, book }] : []
  })
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4 lg:gap-x-10">
      {deals.map(({ item, book }) => (
        <li key={book.id}>
          <BookCard book={book} headingLevel={headingLevel} />
          <Slots item={dealNow(flash, item)} flash={flash} />
          {/* The short list is an invitation to the whole one. */}
          {!limit && <QuickAdd book={book} />}
        </li>
      ))}
    </ul>
  )
}

function Slots({ item, flash }: { item: FlashItem; flash: Flash }) {
  const { state } = useShop()
  const limit = `mỗi người ${item.perUserLimit} cuốn`
  if (!flash.running) {
    return (
      <p className="mt-1 text-sm">
        Giá sale <strong>{formatPrice(item.price)}</strong>, {item.slots} suất, {limit}
      </p>
    )
  }
  // The card says already that there is none.
  if (availableCopies(state, item.bookId) === 0) return null
  // A deal with a single slot has none before the sale opens to everyone.
  const waiting = flash.early && item.left === 0
  return (
    <div className="mt-1 text-sm">
      <div aria-hidden="true" className="h-1.5 border border-current">
        <div className="h-full bg-current" style={{ width: `${item.slots > 0 ? (item.left / item.slots) * 100 : 0}%` }} />
      </div>
      <p className="mt-1">
        {waiting
          ? `Hết suất vào sớm, mở tiếp lúc ${timeOf(flash.startsAt)}.`
          : item.left === 0
            ? 'Đã hết suất, còn bán giá thường.'
            : state.account && item.mine === 0
              ? `Bạn đã mua đủ ${item.perUserLimit} cuốn giá sale.`
              : `Còn ${item.left} trên ${item.slots} suất${flash.early ? ' vào sớm' : ''}, ${limit}`}
      </p>
    </div>
  )
}
