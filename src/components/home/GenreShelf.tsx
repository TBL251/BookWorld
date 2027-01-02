import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { useShelfLine } from '../../hooks/useNear'
import { useCategories } from '../../hooks/useStorefront'
import { LONGEST_TITLE, shortTitle } from '../../services/covers'
import { RevealTitle } from '../ui/RevealTitle'
import './GenreShelf.css'

const MOST = 8

export function GenreShelf() {
  const books = useCatalogue()
  const filled = useCategories().filter((category) => books.some((book) => book.category === category.id))
  const shelfRef = useRef<HTMLDivElement>(null)
  useShelfLine(shelfRef, '.spine', books.length)

  return (
    <section data-tone="indigo" data-theme="dark" className="tone pt-[clamp(6rem,14vw,12rem)] pb-[clamp(3rem,8vw,7rem)] pointer-coarse:pt-[clamp(4rem,14vw,12rem)]">
      <div className="container-page">
        <RevealTitle className="text-section font-extrabold tracking-[-0.03em]">
          Cả kệ sách, <em className="serif">nhìn từ gáy</em>
        </RevealTitle>
      </div>
      <div ref={shelfRef} className="shelf-scroller mt-12">
        <ul className="shelf">
          {filled.map((category) => {
            const own = books.filter((book) => book.category === category.id)
            const all = `/store?category=${category.id}`
            return (
              <li key={category.id}>
                <ul className="spines">
                  {own.slice(0, MOST).map((book) => (
                    <li key={book.id}>
                      <Link
                        to={`/store/${book.id}`}
                        className="spine"
                        aria-label={book.title.length > LONGEST_TITLE ? book.title : undefined}
                        style={{
                          background: book.cover.background,
                          color: book.cover.foreground,
                          // Longer titles make taller books; dearer ones are thicker, up to a price that is not a wall yet.
                          height: `${Math.min(21, 13 + book.title.length * 0.36)}rem`,
                          width: `${Math.min(5.5, 3 + book.price / 90_000)}rem`,
                        }}
                      >
                        <span>{shortTitle(book.title)}</span>
                      </Link>
                    </li>
                  ))}
                  {own.length > MOST && (
                    <li>
                      <Link to={all} className="spine-more" aria-label={`Xem thêm ${own.length - MOST} cuốn ${category.name}`}>
                        +{own.length - MOST}
                      </Link>
                    </li>
                  )}
                </ul>
                <h3 className="shelf-label">
                  <Link to={all} className="text-link">
                    {category.name}
                  </Link>
                </h3>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
