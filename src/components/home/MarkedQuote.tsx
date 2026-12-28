import { Link } from 'react-router-dom'
import { Highlight } from '../ui/Highlight'

export function MarkedQuote() {
  return (
    <section className="py-[clamp(5rem,14vw,12rem)]">
      <figure className="container-page">
        <blockquote className="font-accent text-[clamp(1.875rem,5.4vw,5rem)] leading-[1.35] font-medium italic">
          <p>
            Trăm năm trong cõi người ta,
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
