import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { BookCover } from '../components/book/BookCover'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { findTier } from '../data/membership'
import { useShelfLine } from '../hooks/useNear'
import { useEbooks } from '../hooks/useStorefront'
import { isRemote } from '../lib/supabase'
import { countInWords } from '../services/pricing'
import { canRead, loadProgress } from '../services/reading'
import './EbooksPage.css'
import './EbooksPage.phone.css'

export function EbooksPage() {
  const { state } = useShop()
  const ebooks = useEbooks()
  const tier = state.account?.tier
  const rowRef = useRef<HTMLUListElement>(null)
  useShelfLine(rowRef, 'li', ebooks.length)

  return (
    <section data-theme="dark" className="ebooks">
      <title>Ebook | BookWorld</title>
      <meta name="description" content={`Đọc trên web ${countInWords(ebooks.length).toLowerCase()} tập văn học Việt Nam đã hết thời hạn bảo hộ.`} />
      <div className="container-page">
        <h1 tabIndex={-1} className="text-display">
          Đọc ngay <em className="serif">trên web</em>
        </h1>
        <p className="mt-4 max-w-[40.6em] text-lg">
          {countInWords(ebooks.length)} tập văn học Việt Nam đã hết thời hạn bảo hộ. Cuốn nào cũng đọc thử được, và nghe được bằng
          giọng đọc {isRemote ? 'AI' : 'của thiết bị'}.{' '}
          {!state.account && (
            <>
              <Link to="/account" className="font-bold underline underline-offset-4">
                {isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}
              </Link>{' '}
              để lưu chỗ đang đọc.
            </>
          )}
        </p>
      </div>

      <ul ref={rowRef} className="ebook-row">
        {ebooks.map((ebook) => {
          const open = canRead(tier, ebook)
          const progress = loadProgress(state.accountId, ebook.id)
          return (
            <li key={ebook.id}>
              <Link to={`/ebook/${ebook.id}`} className="group block">
                <div className="ebook">
                  <div aria-hidden="true" className="ebook-page">
                    <p>{ebook.opening}</p>
                  </div>
                  <div className="ebook-cover cover-frame">
                    <BookCover book={{ ...findBook(ebook.bookId)!, title: ebook.title, author: ebook.author }} firstScreen />
                  </div>
                </div>
                <h2 className="mt-6 text-2xl leading-tight font-extrabold tracking-tight group-hover:underline">{ebook.title}</h2>
                <p className="font-accent text-lg font-medium italic">{ebook.author}</p>
                <p className="mt-2">{ebook.description}</p>
                <p className="mt-3">
                  <strong className="text-highlight">{open ? (progress ? `Đọc tiếp, ${progress.percent}%` : 'Đọc trọn cuốn') : 'Đọc thử'}</strong>
                  <br />
                  <span className="text-sm text-soft">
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
