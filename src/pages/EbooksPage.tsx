import { Link } from 'react-router-dom'
import { BookCover } from '../components/book/BookCover'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { ebooks } from '../data/ebooks'
import { findTier } from '../data/membership'
import { isRemote } from '../lib/supabase'
import { canRead, loadProgress } from '../services/reading'

export function EbooksPage() {
  const { state } = useShop()
  const tier = state.account?.tier

  return (
    <section className="container-page pt-10 pb-24">
      <title>Ebook | BookWorld</title>
      <meta name="description" content="Đọc trên web bốn tập văn học Việt Nam đã hết thời hạn bảo hộ." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Đọc ngay trên web
      </h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        Bốn tập văn học Việt Nam đã hết thời hạn bảo hộ. Cuốn nào cũng đọc thử được, và nghe được bằng giọng
        đọc của thiết bị.{' '}
        {!state.account && (
          <>
            <Link to="/account" className="font-bold underline underline-offset-4">
              {isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}
            </Link>{' '}
            để lưu chỗ đang đọc.
          </>
        )}
      </p>

      <ul className="mt-10 border-t-2 border-ink">
        {ebooks.map((ebook) => {
          const open = canRead(tier, ebook)
          const progress = loadProgress(state.accountId, ebook.id)
          return (
            <li key={ebook.id} className="border-b-2 border-ink">
              <Link
                to={`/ebook/${ebook.id}`}
                className="group grid grid-cols-[6rem_1fr] items-center gap-x-6 gap-y-3 py-6 sm:grid-cols-[8rem_1fr] md:grid-cols-[8rem_1fr_14rem] md:gap-x-10"
              >
                <div className="cover-frame">
                  <BookCover book={{ ...findBook(ebook.bookId)!, title: ebook.title, author: ebook.author }} />
                </div>
                <div>
                  <h2 className="text-2xl leading-tight font-extrabold tracking-tight group-hover:underline sm:text-3xl">
                    {ebook.title}
                  </h2>
                  <p className="text-muted">{ebook.author}</p>
                  <p className="mt-2 max-w-[52ch]">{ebook.description}</p>
                </div>
                <p className="max-md:col-start-2">
                  <strong>{open ? (progress ? `Đọc tiếp, ${progress.percent}%` : 'Đọc trọn cuốn') : 'Đọc thử'}</strong>
                  <br />
                  <span className="text-sm text-muted">
                    {ebook.requiredTier === 'free'
                      ? 'Mở cho mọi người'
                      : `Trọn cuốn từ gói ${findTier(ebook.requiredTier).name}`}
                  </span>
                </p>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
