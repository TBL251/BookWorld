import { X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { findBook } from '../../data/books'
import { findTier } from '../../data/membership'
import { useVouchers } from '../../hooks/useVouchers'
import { isRemote, wasSignedIn } from '../../lib/supabase'
import { bookPrice, slotsExceeded } from '../../services/flashSale'
import { availableCopies, cartExceedsSlots, cartHasShortage, cartPrice, cartTooBig, MAX_PER_ORDER } from '../../services/orders'
import { calculatePrice, formatPrice } from '../../services/pricing'
import { tierAbove } from '../../services/tiers'
import { offersFor } from '../../services/vouchers'
import { BookCover } from '../book/BookCover'
import { OldPrice } from '../book/BookPrice'
import { Dialog } from '../ui/Dialog'
import { QuantityControl } from './QuantityControl'

export function CartDrawer() {
  const { state, status, isCartOpen, setCartOpen, setQuantity } = useShop()
  const close = () => setCartOpen(false)
  // Someone signed in whose account is still on its way. The cart of a guest would be the wrong one.
  const waiting = !state.account && status !== 'ready' && wasSignedIn()
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0)
  const price = cartPrice(state)
  const shortage = cartHasShortage(state) || cartExceedsSlots(state)
  const above = tierAbove(state.account?.tier)
  // A code needs an account.
  const { vouchers } = useVouchers(isCartOpen && state.account !== null)
  const usable = state.account && vouchers ? offersFor(state, vouchers).filter(({ reason }) => !reason) : []
  const saving = above ? calculatePrice(price.subtotal, { memberPercent: above.percent }).memberDiscount - price.memberDiscount : 0

  return (
    <Dialog open={isCartOpen} onClose={close} labelledBy="cart-title" className="drawer">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 id="cart-title" className="text-2xl font-extrabold tracking-tight">
            Giỏ hàng
          </h2>
          <button type="button" aria-label="Đóng giỏ hàng" className="grid size-11 place-items-center" onClick={close}>
            <X aria-hidden="true" />
          </button>
        </div>

        <p aria-live="polite" className="sr-only">
          {!waiting && (count > 0 ? `Giỏ có ${count} cuốn, tạm tính ${formatPrice(price.total)}` : 'Giỏ hàng trống')}
        </p>

        {waiting ? (
          <p className="px-5 py-8">
            {status === 'loading' ? 'Đang tải giỏ hàng…' : 'Chưa tải được giỏ hàng của bạn. Kiểm tra mạng rồi thử lại.'}
          </p>
        ) : count === 0 ? (
          <div className="px-5 py-8">
            <p>Giỏ chưa có cuốn nào.</p>
            <Link to="/store" className="text-link mt-2" onClick={close}>
              Chọn sách ở cửa hàng
            </Link>
          </div>
        ) : (
          <>
            <ul data-lenis-prevent className="flex-1 divide-y divide-ink/15 overflow-y-auto overscroll-contain px-5">
              {state.cart.map(({ bookId, quantity }) => {
                const book = findBook(bookId)!
                const available = availableCopies(state, bookId)
                const unitPrice = bookPrice(state, book)
                const slots = slotsExceeded(state, book, { bookId, quantity })
                return (
                  <li key={bookId} className="grid grid-cols-[4.5rem_1fr] gap-4 py-5">
                    <div className="cover-frame">
                      <BookCover book={book} />
                    </div>
                    <div>
                      <p className="leading-snug font-bold">{book.title}</p>
                      <p className="text-sm text-muted">
                        {formatPrice(unitPrice)}{' '}
                        {unitPrice < book.price && <OldPrice price={unitPrice} normal={book.price} />}
                      </p>
                      {quantity > available && (
                        <p className="mt-1 text-sm font-medium text-error">
                          {book.hidden ? 'Cuốn này không còn bán.' : available === 0 ? 'Cuốn này vừa hết hàng.' : `Chỉ còn ${available} cuốn.`}{' '}
                          <button type="button" className="min-h-11 underline" onClick={() => setQuantity(bookId, available)}>
                            {available === 0 ? 'Bỏ khỏi giỏ' : `Giảm còn ${available}`}
                          </button>
                        </p>
                      )}
                      {quantity <= available && slots !== null && (
                        <p className="mt-1 text-sm font-medium text-error">
                          Giá flash sale chỉ còn {slots} suất cho bạn{state.flash?.early && ' trước giờ mở chung'}.{' '}
                          <button type="button" className="min-h-11 underline" onClick={() => setQuantity(bookId, slots)}>
                            Giảm còn {slots}
                          </button>
                        </p>
                      )}
                      <div className="mt-3 flex items-center justify-between">
                        <QuantityControl book={book} quantity={quantity} />
                        <button
                          type="button"
                          className="min-h-11 px-2 text-sm font-medium underline"
                          aria-label={`Xóa ${book.title} khỏi giỏ`}
                          onClick={() => setQuantity(bookId, 0)}
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="border-t border-ink/15 p-5">
              {state.account && price.memberDiscount > 0 && (
                <p className="flex items-baseline justify-between">
                  Gói {findTier(state.account.tier).name} giảm <span>−{formatPrice(price.memberDiscount)}</span>
                </p>
              )}
              <p className="flex items-baseline justify-between text-lg">
                Tạm tính <strong>{formatPrice(price.total)}</strong>
              </p>
              {isRemote && <p className="text-sm text-muted">Chưa gồm phí giao hàng, tính theo nơi nhận.</p>}
              {above && saving > 0 && (
                <p className="mt-3 text-sm">
                  Gói {above.name}, {formatPrice(above.price)} cho 30 ngày, giảm thêm {formatPrice(saving)} cho giỏ này.{' '}
                  <Link to="/membership" className="font-bold underline underline-offset-4" onClick={close}>
                    Xem các gói
                  </Link>
                </p>
              )}
              {shortage || cartTooBig(state) ? (
                <p className="mt-4 font-medium text-error">
                  {shortage ? 'Chỉnh số lượng ở trên để đặt hàng tiếp.' : `Mỗi đơn có tối đa ${MAX_PER_ORDER} cuốn. Bớt sách để đặt hàng, phần còn lại đặt thành đơn khác.`}
                </p>
              ) : (
                <>
                  {usable.length > 0 && (
                    <Link to="/checkout#voucher" className="text-link mt-1" onClick={close}>
                      Có {usable.length} voucher dùng được, giảm {usable.length > 1 && 'tới '}
                      {formatPrice(usable[0].discount)}
                    </Link>
                  )}
                  <Link to="/checkout" className="button mt-4 w-full" onClick={close}>
                    <span className="bw-fold">Đặt hàng</span>
                  </Link>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}
