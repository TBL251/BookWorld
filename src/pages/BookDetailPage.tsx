import { Link, useParams } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { BookCover } from '../components/book/BookCover'
import { Reviews } from '../components/book/Reviews'
import { ShelfSelect } from '../components/tracker/ShelfSelect'
import { useShop } from '../context/shop'
import { isRemote } from '../lib/supabase'
import { books, findBook, findCategory, findMood } from '../data/books'
import { ebooks } from '../data/ebooks'
import { availableCopies, quantityInCart } from '../services/orders'
import { formatPrice } from '../services/pricing'
import { NotFoundPage } from './NotFoundPage'

export function BookDetailPage() {
  const { state, status, setQuantity, setCartOpen } = useShop()
  const book = findBook(useParams().slug)
  // It may be a new book whose data is still on the way.
  if (!book) return status === 'loading' ? <p className="container-page py-20">Đang tải sách…</p> : <NotFoundPage />

  const available = availableCopies(state, book.id)
  const inCart = quantityInCart(state, book.id)
  const mood = findMood(book.mood)
  const category = findCategory(book.category)
  const ebook = ebooks.find((item) => item.bookId === book.id)
  const related = books.filter((other) => other.mood === book.mood && other.id !== book.id).slice(0, 4)

  return (
    <>
      <title>{`${book.title} | BookWorld`}</title>
      <meta name="description" content={book.description} />
      <section className="container-page grid gap-x-16 gap-y-10 pt-10 pb-20 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
        <div className="cover-frame mx-auto w-full max-w-64 md:max-w-none">
          <BookCover book={book} firstScreen />
        </div>
        <div className="self-center">
          <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
            {book.title}
          </h1>
          <p className="mt-2 text-lg text-muted">{book.author}</p>
          <p className="mt-6 max-w-[60ch] text-lg">{book.description}</p>
          <p className="mt-4 flex flex-wrap gap-x-6">
            <Link to={`/store?mood=${mood.id}`} className="text-link">
              {mood.name}
            </Link>
            <Link to={`/store?category=${category.id}`} className="text-link">
              {category.name}
            </Link>
          </p>
          {ebook && (
            <Link to={`/ebook/${ebook.id}`} className="text-link">
              Đọc trên web: {ebook.title}, {ebook.author}
            </Link>
          )}
          {state.account && <ShelfSelect book={book} className="mt-4 max-w-60" />}
          {book.fictional && (
            <p className="mt-3 text-sm text-muted">Sách minh họa: cuốn này không có thật, được viết riêng cho bản demo.</p>
          )}

          <p className="mt-8 text-3xl font-extrabold tracking-tight">{formatPrice(book.price)}</p>
          {isRemote && <p className="text-sm text-muted">Chưa gồm phí giao hàng</p>}
          {available > 0 ? (
            <>
              <p className="mt-1 text-muted">
                Còn {available} cuốn{inCart > 0 && `, ${inCart} cuốn đang trong giỏ của bạn`}
              </p>
              <button
                type="button"
                className="button mt-5"
                onClick={() => {
                  setQuantity(book.id, inCart + 1)
                  setCartOpen(true)
                }}
              >
                <span className="bw-fold">{inCart >= available ? 'Xem giỏ hàng' : 'Thêm vào giỏ'}</span>
              </button>
            </>
          ) : (
            <>
              <button type="button" className="button mt-5" disabled>
                <span className="bw-fold">{book.hidden ? 'Không còn bán' : 'Hết hàng'}</span>
              </button>
              {book.stock > 0 && !book.hidden && (
                <p className="mt-3 max-w-[50ch] text-muted">
                  {isRemote
                    ? 'Kho dùng chung cho mọi người và cuốn này vừa hết.'
                    : 'Các đơn thử của bạn đã lấy hết sách này. Dùng “Đặt lại dữ liệu demo” ở cuối trang để có hàng trở lại.'}
                </p>
              )}
            </>
          )}
        </div>
      </section>
      {isRemote && <Reviews key={book.id} book={book} />}
      {related.length > 0 && (
        <section className="container-page pb-24">
          <h2 className="text-3xl font-extrabold tracking-tight">Cùng tâm trạng {mood.name.toLowerCase()}</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4 lg:gap-x-10">
            {related.map((other) => (
              <li key={other.id}>
                <BookCard book={other} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
