import { Link } from 'react-router-dom'
import { findEbook } from '../../data/ebooks'
import { useShowcase } from '../../hooks/useStorefront'
import { Highlight } from '../ui/Highlight'
import { PenStroke } from '../ui/PenStroke'

export function MarkedQuote() {
  const { before, penned, marked, intro, ebookId } = useShowcase().quote
  const ebook = findEbook(ebookId)!
  return (
    <section data-tone="paper" className="tone pt-[clamp(2rem,6vw,6rem)] pb-[clamp(8rem,18vw,16rem)] pointer-coarse:pb-[clamp(5rem,18vw,16rem)]">
      <figure className="container-page">
        <blockquote className="font-accent text-[clamp(1.875rem,5.4vw,5rem)] leading-[1.35] font-medium italic">
          <p>
            {before} <PenStroke>{penned}</PenStroke>
            <br />
            <Highlight>{marked}</Highlight>
          </p>
        </blockquote>
        <figcaption className="mt-8 text-lg">
          {intro}{' '}
          <Link to={`/store/${ebook.bookId}`} className="font-bold underline underline-offset-4">
            {ebook.title}
          </Link>
          , {ebook.author}.{' '}
          <Link to={`/ebook/${ebook.id}`} className="font-bold underline underline-offset-4">
            Đọc trên web
          </Link>
        </figcaption>
      </figure>
    </section>
  )
}
