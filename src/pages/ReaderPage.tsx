import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Reader } from '../components/reader/Reader'
import { useShop } from '../context/shop'
import { findEbook, type Chapter, type Ebook } from '../data/ebooks'
import { NotFoundPage } from './NotFoundPage'

export function ReaderPage() {
  const ebook = findEbook(useParams().slug)
  if (!ebook) return <NotFoundPage />
  return <LoadedReader key={ebook.id} ebook={ebook} />
}

function LoadedReader({ ebook }: { ebook: Ebook }) {
  const { state } = useShop()
  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    ebook.load().then(
      (loaded) => current && setChapters(loaded),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [ebook])

  if (!chapters) {
    return (
      <section className="container-page py-20">
        <title>{`${ebook.title} | BookWorld`}</title>
        <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
          {ebook.title}
        </h1>
        <p role="status" className="mt-4">
          {failed ? 'Chưa tải được nội dung. Kiểm tra kết nối mạng rồi tải lại trang.' : 'Đang mở sách…'}
        </p>
      </section>
    )
  }
  // A new key starts over with the marks and position of the other account or tier.
  return <Reader key={`${state.accountId}-${state.account?.tier}`} ebook={ebook} chapters={chapters} />
}
