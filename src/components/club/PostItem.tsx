import { useId, useState } from 'react'
import type { ClubComment, ClubStore } from '../../hooks/useClub'
import { MAX_COMMENT, validateComment } from '../../services/club'
import { NameField } from './NameField'
import { PostForm } from './PostForm'

interface PostItemProps {
  id: string
  title: string
  text: string
  /** For example "Hà (bài mẫu)". */
  byline: string
  hidden?: boolean
  samples?: { author: string; text: string }[]
  comments: ClubComment[]
  store: ClubStore
  canWrite: boolean
  isSample?: boolean
  mine?: boolean
  /** Online only. */
  name?: string
  onName?: (name: string) => void
  onRemove?: () => void
}

const textButton = 'min-h-11 min-w-11 text-left font-medium underline underline-offset-4'

export function PostItem({ id, title, text, byline, hidden, samples = [], comments, store, canWrite, isSample = false, mine, name, onName, onRemove }: PostItemProps) {
  const [open, setOpen] = useState<'comment' | 'edit' | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)
  const errorId = useId()

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const field = event.currentTarget.querySelector('textarea')!
    setSending(true)
    const problem = validateComment(field.value) || (await store.comment(id, isSample, { name: name ?? '', text: field.value }))
    setSending(false)
    setError(problem)
    if (problem) field.focus()
    else setOpen(null)
  }
  const act = async (action: Promise<string>, done: string) => {
    const problem = await action
    setStatus(problem || done)
  }

  if (open === 'edit') {
    return (
      <article aria-label={title} className="club-note">
        <PostForm
          post={{ title, text }}
          onCancel={() => setOpen(null)}
          onSave={async (input) => {
            const problem = await store.edit(id, input)
            if (!problem) setOpen(null)
            return problem
          }}
        />
      </article>
    )
  }

  return (
    <article aria-label={title} className="club-note" {...(mine && { 'data-mine': true, tabIndex: -1 })}>
      <h3 className="scroll-mt-24 text-2xl leading-tight font-extrabold tracking-tight break-words">{title}</h3>
      <p className="mt-1 text-sm">{byline}</p>
      {hidden && <p className="mt-2 font-bold">Bài này đang bị ẩn, người khác không thấy.</p>}
      <p className="mt-3 break-words whitespace-pre-line">{text}</p>

      {samples.length + comments.length > 0 && (
        <ul className="mt-5 space-y-3 border-l-2 border-ink/40 pl-4" aria-label="Bình luận">
          {samples.map((comment) => (
            <li key={comment.text}>
              <span className="font-bold">{comment.author}</span> <span className="text-sm">(mẫu)</span>
              <p>{comment.text}</p>
            </li>
          ))}
          {comments.map((comment) => (
            <li key={comment.id}>
              <span className="font-bold break-words">{comment.name}</span>
              {comment.hidden && <span className="text-sm"> (đang bị ẩn)</span>}
              <p className="break-words whitespace-pre-line">{comment.text}</p>
              {comment.mine ? (
                <button
                  type="button"
                  className={`${textButton} text-sm`}
                  aria-label={`Xóa bình luận: ${comment.text.slice(0, 40)}`}
                  onClick={() => void act(store.remove('comment', comment.id), 'Đã xóa bình luận.')}
                >
                  Xóa
                </button>
              ) : (
                canWrite &&
                store.report && (
                  <button
                    type="button"
                    className={`${textButton} text-sm`}
                    aria-label={`Báo cáo bình luận: ${comment.text.slice(0, 40)}`}
                    onClick={() => void act(store.report!('comment', comment.id), 'Đã báo cáo bình luận. Cảm ơn bạn.')}
                  >
                    Báo cáo
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      {open === 'comment' ? (
        <form noValidate onSubmit={(event) => void submit(event)} className="mt-4">
          {name !== undefined && onName && <NameField name={name} onName={onName} />}
          <label className="mt-3 block font-medium">
            Bình luận của bạn
            <textarea
              autoFocus
              rows={3}
              maxLength={MAX_COMMENT}
              className="field mt-1"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
            />
          </label>
          {error && (
            <p id={errorId} className="mt-1 text-sm font-medium text-error">
              {error}
            </p>
          )}
          <div className="mt-2 flex gap-6">
            <button type="submit" className="text-link" disabled={sending}>
              {store.report ? 'Gửi bình luận' : 'Lưu bình luận'}
            </button>
            <button
              type="button"
              className={textButton}
              onClick={() => {
                setOpen(null)
                setError('')
              }}
            >
              Bỏ
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-x-6">
          {canWrite && !hidden && (
            <button type="button" className={textButton} aria-label={`Bình luận bài ${title}`} onClick={() => setOpen('comment')}>
              Bình luận
            </button>
          )}
          {mine ? (
            <>
              <button type="button" className={textButton} aria-label={`Sửa bài ${title}`} onClick={() => setOpen('edit')}>
                Sửa
              </button>
              <button type="button" className={textButton} aria-label={`Xóa bài ${title}`} onClick={onRemove}>
                Xóa bài
              </button>
            </>
          ) : (
            canWrite &&
            !isSample &&
            store.report && (
              <button
                type="button"
                className={textButton}
                aria-label={`Báo cáo bài ${title}`}
                onClick={() => void act(store.report!('post', id), 'Đã báo cáo bài này. Cảm ơn bạn.')}
              >
                Báo cáo
              </button>
            )
          )}
        </div>
      )}
      <p role="status" className="font-medium empty:hidden">
        {status}
      </p>
    </article>
  )
}
