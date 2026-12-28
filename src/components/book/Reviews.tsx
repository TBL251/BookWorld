import { useCallback, useEffect, useState } from 'react'
import { useShop } from '../../context/shop'
import { getSupabase } from '../../lib/supabase'
import { formatDate } from '../../services/accounts'
import type { Book } from '../../types'
import { Stars } from './Stars'

interface ReviewData {
  count: number
  average: number | null
  mayReview: boolean
  mine: { name: string; rating: number; body: string; hidden: boolean } | null
  reviews: { id: number; name: string; rating: number; body: string; at: string; mine: boolean }[]
}

const FAILED = 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'

/** Online shop only: reviews by people who received the book. */
export function Reviews({ book }: { book: Book }) {
  const { state } = useShop()
  const [data, setData] = useState<ReviewData | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [writing, setWriting] = useState(false)

  const load = useCallback(async () => {
    try {
      const answer = await (await getSupabase()).rpc('book_reviews', { p_book_id: book.id })
      if (answer.error) throw answer.error
      setData(answer.data as ReviewData)
      setError('')
    } catch {
      setError(FAILED)
    }
  }, [book.id])

  // Again after signing in or out, because `mine` belongs to the account.
  useEffect(() => {
    const start = window.setTimeout(() => void load())
    return () => clearTimeout(start)
  }, [load, state.accountId])

  const send = async (name: 'save_review' | 'delete_my_review', args: Record<string, unknown>, message: string) => {
    setStatus('')
    try {
      const answer = await (await getSupabase()).rpc(name, { p_book_id: book.id, ...args })
      if (answer.error) return answer.error.code === 'BW001' ? answer.error.message : FAILED
    } catch {
      return FAILED
    }
    await load()
    setWriting(false)
    setStatus(message)
    return ''
  }

  return (
    <section aria-labelledby="reviews-title" className="container-page pb-20">
      <h2 id="reviews-title" className="text-3xl font-extrabold tracking-tight">
        Đánh giá từ người đã nhận sách
      </h2>
      {error && (
        <p role="alert" className="mt-3 font-medium text-error">
          {error}{' '}
          <button type="button" className="min-h-11 underline" onClick={() => void load()}>
            Thử lại
          </button>
        </p>
      )}
      {data && (
        <>
          <p className="mt-3 text-lg">
            {data.average === null ? (
              'Chưa có đánh giá nào.'
            ) : (
              <>
                <Stars rating={data.average} /> <strong>{String(data.average).replace('.', ',')}</strong> trên 5, {data.count} đánh giá
              </>
            )}
          </p>
          <p role="status" className="min-h-6 font-medium">
            {status}
          </p>
          {data.mine?.hidden && <p className="font-medium">Đánh giá của bạn đang bị cửa hàng ẩn, người khác không thấy.</p>}

          {data.mayReview &&
            (writing ? (
              <ReviewForm
                mine={data.mine}
                accountName={state.account?.profile.name ?? ''}
                onCancel={() => setWriting(false)}
                onSave={(review) => send('save_review', review, 'Đã lưu đánh giá.')}
              />
            ) : (
              <div className="flex flex-wrap gap-x-8">
                <button type="button" className="text-link" onClick={() => setWriting(true)}>
                  {data.mine ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'}
                </button>
                {data.mine && (
                  <button
                    type="button"
                    className="text-link text-error"
                    onClick={async () => setError(await send('delete_my_review', {}, 'Đã xóa đánh giá.'))}
                  >
                    Xóa đánh giá
                  </button>
                )}
              </div>
            ))}

          {data.reviews.length > 0 && (
            <ul className="mt-4 max-w-3xl divide-y divide-ink/15 border-t-2 border-ink">
              {data.reviews.map((review) => (
                <li key={review.id} className="py-4">
                  <p>
                    <Stars rating={review.rating} /> <strong className="ml-1 break-words">{review.name}</strong>
                    {review.mine && ' (bạn)'} <span className="text-sm text-muted">{formatDate(review.at)}</span>
                  </p>
                  {review.body && <p className="mt-1 max-w-[43.9em] break-words whitespace-pre-line">{review.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

interface ReviewFormProps {
  mine: ReviewData['mine']
  accountName: string
  onCancel: () => void
  /** Returns why it failed, or nothing. */
  onSave: (review: { p_name: string; p_rating: number; p_body: string }) => Promise<string>
}

function ReviewForm({ mine, accountName, onCancel, onSave }: ReviewFormProps) {
  const [rating, setRating] = useState(mine?.rating ?? 0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  return (
    <form
      noValidate
      className="mt-4 max-w-xl bg-white p-5"
      onSubmit={async (event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const name = String(data.get('name')).trim()
        if (!rating || !name) {
          setError(rating ? 'Nhập tên hiển thị.' : 'Chọn số sao.')
          return
        }
        setSending(true)
        setError(await onSave({ p_name: name, p_rating: rating, p_body: String(data.get('body')) }))
        setSending(false)
      }}
    >
      <fieldset>
        <legend className="font-medium">Số sao</legend>
        <div className="flex flex-wrap gap-x-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className={`grid size-11 cursor-pointer place-items-center text-3xl leading-none has-[:focus-visible]:outline-3 ${value <= rating ? '' : 'opacity-30'}`}
            >
              <input type="radio" name="rating" className="sr-only" checked={rating === value} onChange={() => setRating(value)} />
              <span aria-hidden="true">★</span>
              <span className="sr-only">{value} sao</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-3 block font-medium">
        Tên hiển thị (mọi người thấy)
        {/* Only the given name: the full one in the profile is for parcels. */}
        <input name="name" maxLength={50} autoComplete="off" defaultValue={mine?.name ?? accountName.trim().split(' ').at(-1)} className="field mt-1" />
      </label>
      <label className="mt-3 block font-medium">
        Nhận xét (không bắt buộc)
        <textarea name="body" rows={4} maxLength={1000} defaultValue={mine?.body} className="field mt-1" />
      </label>
      <p role="alert" className="mt-2 font-medium text-error empty:hidden">
        {error}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <button type="submit" className="button" disabled={sending}>
          <span className="bw-fold">{sending ? 'Đang lưu…' : 'Lưu đánh giá'}</span>
        </button>
        <button type="button" className="text-link" onClick={onCancel}>
          Thôi
        </button>
      </div>
    </form>
  )
}
