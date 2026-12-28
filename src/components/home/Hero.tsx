import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { BookFlip } from './BookFlip'

export function Hero() {
  const { length } = useCatalogue()

  return (
    <section className="ruled-paper flex min-h-[calc(100svh-var(--header-height))] items-center overflow-hidden pt-10 pb-24 lg:pb-10">
      <div className="container-page grid items-center gap-x-10 gap-y-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="relative z-10">
          <h1 tabIndex={-1} className="text-hero font-extrabold tracking-[-0.03em]">
            MỞ MỘT TRANG,{' '}
            <em className="highlight-mark highlight-draw font-accent font-medium tracking-[-0.01em] whitespace-nowrap">
              đi thật xa.
            </em>
          </h1>
          <p className="mt-6 max-w-[34ch] text-lg text-muted">
            {length} cuốn sách để bạn chọn theo tâm trạng, không cần biết trước tên.
          </p>
          <Link to="/store" className="button mt-8">
            <span className="bw-fold">KHÁM PHÁ CỬA HÀNG</span>
          </Link>
        </div>
        <BookFlip />
      </div>
    </section>
  )
}
