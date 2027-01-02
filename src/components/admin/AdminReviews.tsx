import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAdminData } from '../../hooks/useAdminData'
import { formatDate } from '../../services/accounts'
import { callAdmin } from '../../services/admin'
import { Stars } from '../book/Stars'
import { LoadState } from './LoadState'

interface AdminReview {
  id: number
  bookId: string
  title: string
  name: string
  rating: number
  body: string
  hidden: boolean
  at: string
}

/** What `admin_reviews` gives at once. */
const MOST = 200

export function AdminReviews() {
  const { data: reviews, error, reload } = useAdminData<AdminReview[]>('admin_reviews')
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState('')
  const [rating, setRating] = useState('')
  const [shown, setShown] = useState('')

  if (!reviews) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải đánh giá…</p>

  const listed = reviews.filter((review) => (!rating || review.rating === Number(rating)) && (!shown || review.hidden === (shown === 'hidden')))

  return (
    <>
      <LoadState error={error || failed} onRetry={reload} />
      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
        <label className="min-w-36 flex-1 font-medium sm:max-w-52">
          Số sao
          <select className="field mt-1" value={rating} onChange={(event) => setRating(event.target.value)}>
            <option value="">Tất cả</option>
            {[1, 2, 3, 4, 5].map((stars) => (
              <option key={stars} value={stars}>
                {stars} sao
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-36 flex-1 font-medium sm:max-w-52">
          Trạng thái
          <select className="field mt-1" value={shown} onChange={(event) => setShown(event.target.value)}>
            <option value="">Tất cả</option>
            <option value="visible">Đang hiện</option>
            <option value="hidden">Đang ẩn</option>
          </select>
        </label>
      </div>
      {reviews.length >= MOST && <p className="mt-2 text-muted">Chỉ gồm {MOST} đánh giá mới nhất.</p>}
      <p role="status" className="mt-3 min-h-6 font-medium">
        {status}
      </p>
      {listed.length === 0 ? (
        <p className="text-lg">{reviews.length === 0 ? 'Chưa có đánh giá nào.' : 'Không có đánh giá nào ở mục này.'}</p>
      ) : (
        <ul className="mt-2 border-t-2 border-ink">
          {listed.map((review) => (
            <li key={review.id} className="flex flex-wrap items-baseline gap-x-8 gap-y-1 border-b border-ink/15 py-4">
              <div className={`min-w-0 flex-1 basis-72 ${review.hidden ? 'text-muted' : ''}`}>
                <p>
                  <Stars rating={review.rating} />{' '}
                  <Link to={`/store/${review.bookId}`} className="text-link">
                    {review.title}
                  </Link>
                  {review.hidden && ' (đang ẩn)'}
                </p>
                <p className="text-sm text-muted">
                  {review.name}, {formatDate(review.at)}
                </p>
                {review.body && <p className="mt-1 max-w-[43.9em] break-words whitespace-pre-line">{review.body}</p>}
              </div>
              <button
                type="button"
                className="min-h-11 min-w-11 font-medium underline underline-offset-4"
                aria-label={`${review.hidden ? 'Hiện lại' : 'Ẩn'} đánh giá của ${review.name} về ${review.title}`}
                onClick={async () => {
                  const result = await callAdmin('admin_hide_review', { p_id: review.id, p_hidden: !review.hidden })
                  setFailed(result.error ?? '')
                  setStatus(result.error ? '' : `Đã ${review.hidden ? 'hiện lại' : 'ẩn'} đánh giá của ${review.name}.`)
                  await reload()
                }}
              >
                {review.hidden ? 'Hiện lại' : 'Ẩn'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
