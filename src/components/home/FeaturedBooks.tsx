import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { BookCard } from '../book/BookCard'

/** Two shelves; widths differ like real spines and trims do. */
const featuredIds = [
  'so-do',
  'truyen-kieu',
  'gio-dau-mua',
  'may-tinh-nghi-gi',
  'mot-viec-moi-sang',
  'ha-noi-bam-sau-pho-phuong',
  'lap-trinh-tu-con-so-khong',
  'tien-di-dau-het',
]

export function FeaturedBooks() {
  const books = useCatalogue()
  const featured = featuredIds.flatMap((id) => books.find((book) => book.id === id) ?? [])

  return (
    <section data-theme="dark" className="bg-ink py-[clamp(4rem,10vw,9rem)] text-paper">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <h2 className="text-section font-extrabold tracking-[-0.03em]">Tám cuốn để bắt đầu</h2>
          <Link to="/store" className="text-link">
            Xem cả {books.length} cuốn
          </Link>
        </div>
        {[featured.slice(0, 4), featured.slice(4)].filter((shelf) => shelf.length > 0).map((shelf, row) => (
          <ul
            key={shelf[0].id}
            className={`mt-12 grid grid-cols-2 gap-x-5 gap-y-12 lg:items-end lg:gap-x-10 ${
              row === 0 ? 'lg:grid-cols-[1.55fr_1fr_1.25fr_0.9fr]' : 'lg:mt-20 lg:grid-cols-[0.9fr_1.25fr_1fr_1.55fr]'
            }`}
          >
            {shelf.map((book) => (
              <li key={book.id}>
                <BookCard book={book} headingLevel="h3" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  )
}
