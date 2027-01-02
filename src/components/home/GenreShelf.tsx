import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { useShelfLine } from '../../hooks/useNear'
import { useCategories } from '../../hooks/useStorefront'
import { RevealTitle } from '../ui/RevealTitle'
import './GenreShelf.css'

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
          {filled.map((category) => (
            <li key={category.id}>
              <ul className="spines">
                {books
                  .filter((book) => book.category === category.id)
                  .map((book) => (
                    <li key={book.id}>
                      <Link
                        to={`/store/${book.id}`}
                        className="spine"
                        style={{
                          background: book.cover.background,
                          color: book.cover.foreground,
                          // Longer titles make taller books; dearer ones are thicker.
                          height: `${Math.min(21, 13 + book.title.length * 0.36)}rem`,
                          width: `${3 + book.price / 90_000}rem`,
                        }}
                      >
                        <span>{book.title}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
              <h3 className="shelf-label">
                <Link to={`/store?category=${category.id}`} className="text-link">
                  {category.name}
                </Link>
              </h3>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
