import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Reader } from '../components/reader/Reader'
import { useShop } from '../context/shop'
import { findEbook, type Ebook } from '../data/ebooks'
import { loadEbook, type EbookText } from '../services/ebookText'
import { NotFoundPage } from './NotFoundPage'

export function ReaderPage() {
  const ebook = findEbook(useParams().slug)
  if (!ebook) return <NotFoundPage />
  return <LoadedReader key={ebook.id} ebook={ebook} />
}

function LoadedReader({ ebook }: { ebook: Ebook }) {
  const { state, status } = useShop()
  const tier = state.account?.tier
  /** Another account or tier may open more or less of the text, and starts over with its own marks and position. */
  const reader = `${state.accountId}-${tier}`
  const [text, setText] = useState<(EbookText & { reader: string }) | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // Wait for the account, or its owner would first see the sample.
    if (status === 'loading') return
    let current = true
    loadEbook(ebook, tier).then(
      (loaded) => current && setText({ ...loaded, reader }),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [ebook, tier, reader, status])

  if (text?.reader !== reader) {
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
  return <Reader key={reader} ebook={ebook} chapters={text.chapters} unlocked={text.full} />
}
