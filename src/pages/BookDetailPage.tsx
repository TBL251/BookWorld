import { Link, useParams } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { BookCover } from '../components/book/BookCover'
import { OldPrice } from '../components/book/BookPrice'
import { FavoriteButton } from '../components/book/FavoriteButton'
import { Reviews } from '../components/book/Reviews'
import { ShelfSelect } from '../components/tracker/ShelfSelect'
import { Countdown } from '../components/ui/Countdown'
import { useShop } from '../context/shop'
import { useRequireAccount } from '../hooks/useRequireAccount'
import { useShipping } from '../hooks/useShipping'
import { useEbooks } from '../hooks/useStorefront'
import { isRemote, wasSignedIn } from '../lib/supabase'
import { books, findBook, findCategory, findMood } from '../data/books'
import { findTier } from '../data/membership'
import { coverColors, coverTransition, luminance } from '../services/covers'
import { bookPrice, dealFor } from '../services/flashSale'
import { availableCopies, mostInCart, quantityInCart } from '../services/orders'
import { formatPrice, freeShippingFrom } from '../services/pricing'
import './BookDetailPage.css'
import './BookDetailPage.phone.css'
import { NotFoundPage } from './NotFoundPage'

/** The least that delivery costs, and the least that makes it free with this tier. */
function DeliveryFee() {
  const { state } = useShop()
  const { shipping } = useShipping()
  // Unseen until the fees are there: words of the same length keep their room, so that nothing around them moves.
  if (!shipping) {
    return (
      <span aria-hidden="true" className="invisible">
        (từ 15.000đ, miễn phí từ 300.000đ, tùy nơi nhận)
      </span>
    )
  }
  const tier = findTier(state.account?.tier ?? 'free')
  if (tier.freeShipShare === 0) return `(miễn phí với gói ${tier.name})`
  const least = (values: number[]) => formatPrice(Math.min(...values))
  return `(từ ${least(shipping.zones.map(({ fee }) => fee))}, miễn phí từ ${least(shipping.zones.map((zone) => freeShippingFrom(zone, tier.freeShipShare)))}, tùy nơi nhận)`
}

export function BookDetailPage() {
  const { state, status, setQuantity, setCartOpen } = useShop()
  const requireAccount = useRequireAccount()
  const ebooks = useEbooks()
  const book = findBook(useParams().slug)
  // It may be a new book whose data is still on the way.
  if (!book) return status === 'loading' ? <p className="container-page py-20">Đang tải sách…</p> : <NotFoundPage />

  const available = availableCopies(state, book.id)
  const inCart = quantityInCart(state, book.id)
  const deal = dealFor(state, book)
  const mood = findMood(book.mood)
  const category = findCategory(book.category)
  const ebook = ebooks.find((item) => item.bookId === book.id)
  const { background, color } = coverColors(book)
  // Light text means a dark page: the header, buttons and focus rings follow.
  const theme = luminance(color) > luminance(background) ? 'dark' : 'light'
  const others = books.filter((other) => other.id !== book.id)
  const sameMood = others.filter((other) => other.mood === book.mood).slice(0, 4)
  const related = [
    { heading: 'Cùng tâm trạng', name: mood.name, books: sameMood },
    // A book is shown once.
    { heading: 'Cùng thể loại', name: category.name, books: others.filter((other) => other.category === book.category && !sameMood.includes(other)).slice(0, 4) },
  ].filter((group) => group.books.length > 0)

  return (
    <>
      <title>{`${book.title} | BookWorld`}</title>
      <meta name="description" content={book.description} />
      <section data-theme={theme} className="book-hero" style={{ background, color }}>
        <div className="container-page book-hero-grid">
          <div style={coverTransition(book.id)} className="cover-frame book-hero-cover">
            <BookCover book={book} firstScreen />
          </div>
          <div className="book-hero-text">
            <h1 tabIndex={-1} className="book-hero-title">
              {book.title}
            </h1>
            <p className="mt-3 font-accent text-2xl font-medium italic md:text-3xl">{book.author}</p>
            <p className="mt-5 max-w-[40.6em] md:text-lg">{book.description}</p>

            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
              <p className="book-hero-price text-4xl font-extrabold tracking-tight tabular-nums md:text-5xl">
                {formatPrice(bookPrice(state, book))}
              </p>
              {available > 0 ? (
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    requireAccount(
                      'để thêm sách vào giỏ',
                      (current) => {
                        setQuantity(book.id, quantityInCart(current, book.id) + 1)
                        setCartOpen(true)
                      },
                      { guests: true },
                    )
                  }
                >
                  <span className="bw-fold">{inCart >= mostInCart(state, book.id) ? 'Xem giỏ hàng' : 'Thêm vào giỏ'}</span>
                </button>
              ) : (
                <button type="button" className="button" disabled>
                  <span className="bw-fold">{book.hidden ? 'Không còn bán' : 'Hết hàng'}</span>
                </button>
              )}
              <FavoriteButton book={book} />
            </div>
            {deal && available > 0 && (
              <div className="mt-4 border-l-8 border-current pl-4">
                <p className="text-lg font-medium tabular-nums">
                  <OldPrice price={deal.price} normal={book.price} />
                </p>
                <p className="font-bold">
                  <Link to="/flash-sale" className="underline underline-offset-4">
                    Flash sale
                  </Link>
                  : còn {deal.left} trên {deal.slots} suất{state.flash!.early && ' vào sớm'}, mỗi người {deal.perUserLimit} cuốn
                </p>
                <Countdown flash={state.flash!} />
              </div>
            )}
            {available > 0 ? (
              <p className="mt-2">
                Còn {available} cuốn{inCart > 0 && `, ${inCart} cuốn đang trong giỏ của bạn`}
                {isRemote && (
                  <>
                    . Chưa gồm phí giao hàng <DeliveryFee />
                  </>
                )}
              </p>
            ) : (
              book.stock > 0 &&
              !book.hidden && (
                <p className="mt-3 max-w-[33.8em]">
                  {isRemote
                    ? 'Kho dùng chung cho mọi người và cuốn này vừa hết.'
                    : 'Các đơn thử của bạn đã lấy hết sách này. Dùng “Đặt lại dữ liệu demo” ở cuối trang để có hàng trở lại.'}
                </p>
              )
            )}

            <p className="mt-5 flex flex-wrap gap-x-6">
              <Link to={`/store?mood=${mood.id}`} className="text-link">
                {mood.name}
              </Link>
              <Link to={`/store?category=${category.id}`} className="text-link">
                {category.name}
              </Link>
              {ebook && (
                <Link to={`/ebook/${ebook.id}`} className="text-link">
                  Đọc trên web: {ebook.title}, {ebook.author}
                </Link>
              )}
            </p>
            {/* Unseen until the account is there: its room is kept, so that nothing below moves. */}
            {(state.account || (status !== 'ready' && wasSignedIn())) && (
              <ShelfSelect book={book} className={`mt-3 max-w-60 ${state.account ? '' : 'invisible'}`} />
            )}
            {book.fictional && (
              <p className="mt-3 text-sm">Sách minh họa: cuốn này không có thật, được viết riêng cho bản demo.</p>
            )}
          </div>
        </div>
      </section>
      <div className="pt-20">{isRemote && <Reviews key={book.id} book={book} />}</div>
      {related.map((group) => (
        <section key={group.heading} className="container-page pb-24">
          <h2 className="text-section font-extrabold tracking-[-0.03em]">
            {group.heading} <em className="serif">{group.name.toLowerCase()}</em>
          </h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4 lg:gap-x-10">
            {group.books.map((other) => (
              <li key={other.id}>
                <BookCard book={other} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
