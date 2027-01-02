import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { useMiddleLine } from '../../hooks/useNear'
import { useMoods } from '../../hooks/useStorefront'
import { RevealTitle } from '../ui/RevealTitle'

const MOST = 6

export function MoodPicker() {
  const books = useCatalogue()
  const moods = useMoods()
  const shown = moods.slice(0, MOST)
  const listRef = useRef<HTMLUListElement>(null)
  useMiddleLine(listRef, '.mood', shown.map(({ id }) => id).join())

  return (
    <section data-tone="paper" className="tone py-[clamp(6rem,14vw,12rem)] pointer-coarse:py-[clamp(4rem,14vw,12rem)]">
      <div className="container-page">
        <RevealTitle className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
          Hôm nay bạn muốn <em className="serif">đọc để làm gì?</em>
        </RevealTitle>
        <ul ref={listRef} className="mt-8 border-t-2 border-current">
          {shown.map((mood) => (
            <li key={mood.id} className="border-b-2 border-current">
              <Link
                to={`/store?mood=${mood.id}`}
                className="mood group grid items-baseline gap-x-10 gap-y-1 py-6 md:grid-cols-[1.5fr_1fr_auto]"
              >
                <span className="text-mood min-w-0 break-words">
                  <span className="relative inline-block">
                    {mood.name}
                    <svg aria-hidden="true" viewBox="0 0 400 100" preserveAspectRatio="none" className="mood-ring">
                      <path pathLength="1" d="M58 22C140 2 300 0 362 26C410 48 384 84 300 92C200 101 70 100 24 72C-10 48 30 18 120 9" />
                    </svg>
                  </span>
                </span>
                <span className="min-w-0 text-lg break-words">{mood.description}</span>
                <span className="font-medium tabular-nums">
                  {books.filter((book) => book.mood === mood.id).length} cuốn
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {moods.length > MOST && (
          <Link to="/store" className="text-link mt-4">
            Xem cả {moods.length} tâm trạng ở cửa hàng
          </Link>
        )}
      </div>
    </section>
  )
}
