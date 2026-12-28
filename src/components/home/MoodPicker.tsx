import { Link } from 'react-router-dom'
import { moods } from '../../data/books'
import { useCatalogue } from '../../hooks/useCatalogue'

export function MoodPicker() {
  const books = useCatalogue()

  return (
    <section className="py-[clamp(4rem,10vw,9rem)]">
      <div className="container-page">
        <h2 className="text-2xl font-bold text-balance">Hôm nay bạn muốn đọc để làm gì?</h2>
        <ul className="mt-6 border-t-2 border-ink">
          {moods.map((mood) => (
            <li key={mood.id} className="border-b-2 border-ink">
              <Link
                to={`/store?mood=${mood.id}`}
                className="group grid items-baseline gap-x-10 gap-y-1 py-6 md:grid-cols-[1.3fr_1fr_auto]"
              >
                <span className="text-section font-extrabold tracking-[-0.03em]">
                  <span className="highlight-mark highlight-hover">{mood.name}</span>
                </span>
                <span className="text-lg text-muted">{mood.description}</span>
                <span className="font-medium tabular-nums">
                  {books.filter((book) => book.mood === mood.id).length} cuốn
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
