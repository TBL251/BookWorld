import { Link } from 'react-router-dom'
import { Highlight } from '../ui/Highlight'
import { PenStroke } from '../ui/PenStroke'

export function MarkedQuote() {
  return (
    <section data-tone="paper" className="tone pt-[clamp(2rem,6vw,6rem)] pb-[clamp(8rem,18vw,16rem)] pointer-coarse:pb-[clamp(5rem,18vw,16rem)]">
      <figure className="container-page">
        <blockquote className="font-accent text-[clamp(1.875rem,5.4vw,5rem)] leading-[1.35] font-medium italic">
          <p>
            Trăm năm trong <PenStroke>cõi người ta,</PenStroke>
            <br />
            <Highlight>Chữ tài chữ mệnh khéo là ghét nhau.</Highlight>
          </p>
        </blockquote>
        <figcaption className="mt-8 text-lg">
          Hai câu mở đầu{' '}
          <Link to="/store/truyen-kieu" className="font-bold underline underline-offset-4">
            Truyện Kiều
          </Link>
          , Nguyễn Du.{' '}
          <Link to="/ebook/truyen-kieu" className="font-bold underline underline-offset-4">
            Đọc trên web
          </Link>
        </figcaption>
      </figure>
    </section>
  )
}
