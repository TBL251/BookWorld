import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { BookCard } from '../components/book/BookCard'
import { QuickAdd } from '../components/book/QuickAdd'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { useRequireAccount } from '../hooks/useRequireAccount'
import './StorePage.css'
import './StorePage.phone.css'

export function FavoritesPage() {
  const { state, status } = useShop()
  const requireAccount = useRequireAccount()
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Also books that are sold out or no longer on sale; their cards say so.
  const books = state.favorites.flatMap((id) => findBook(id) ?? [])

  useEffect(() => {
    requireAccount('để xem sách yêu thích', () => {}, { replace: true })
  }, [requireAccount])

  // A book that is taken off the page takes its button along, and the keyboard would start again at the top.
  const count = books.length
  const previousCount = useRef(count)
  useEffect(() => {
    if (count < previousCount.current && document.activeElement === document.body) headingRef.current!.focus({ preventScroll: true })
    previousCount.current = count
  }, [count])

  return (
    <section className="container-page pt-10 pb-24">
      <title>Yêu thích | BookWorld</title>
      <h1 ref={headingRef} tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Yêu thích
      </h1>
      {!state.account ? (
        <p className="mt-4">{status === 'error' ? 'Chưa tải được tài khoản của bạn. Kiểm tra mạng rồi tải lại trang.' : 'Đang tải sách yêu thích…'}</p>
      ) : (
        <>
          <p role="status" className="mt-4 text-lg font-bold tabular-nums">
            {count > 0 ? `${count} cuốn` : 'Chưa có cuốn nào.'}
          </p>
          {count > 0 ? (
            <ul className="store-grid">
              {books.map((book) => (
                <li key={book.id}>
                  <BookCard book={book} />
                  <QuickAdd book={book} />
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="mt-2">Bấm trái tim cạnh giá của một cuốn sách để giữ lại ở đây.</p>
              <Link to="/store" className="text-link mt-2">
                Chọn sách ở cửa hàng
              </Link>
            </>
          )}
        </>
      )}
    </section>
  )
}
