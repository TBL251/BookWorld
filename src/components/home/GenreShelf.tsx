import { Link } from 'react-router-dom'
import { categories } from '../../data/books'
import { useCatalogue } from '../../hooks/useCatalogue'
import './GenreShelf.css'

export function GenreShelf() {
  const books = useCatalogue()
  const filled = categories.filter((category) => books.some((book) => book.category === category.id))

  return (
    <section data-theme="dark" className="bg-indigo py-[clamp(4rem,10vw,9rem)] text-paper">
      <div className="container-page">
        <h2 className="text-section font-extrabold tracking-[-0.03em]">Cả kệ sách, nhìn từ gáy</h2>
      </div>
      <div className="shelf-scroller mt-12">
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
