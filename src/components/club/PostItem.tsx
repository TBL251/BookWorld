import { useId, useState } from 'react'
import { useClubNotes } from '../../hooks/useClubNotes'
import { addComment, MAX_COMMENT, removeComment, validateComment } from '../../services/club'

interface PostItemProps {
  id: string
  title: string
  text: string
  /** For example "Hà (bài mẫu)". */
  byline: string
  samples?: { author: string; text: string }[]
  canComment: boolean
  onRemove?: () => void
}

const textButton = 'min-h-11 font-medium underline underline-offset-4'

export function PostItem({ id, title, text, byline, samples = [], canComment, onRemove }: PostItemProps) {
  const { notes, change } = useClubNotes()
  const [isWriting, setWriting] = useState(false)
  const [error, setError] = useState('')
  const errorId = useId()
  const own = notes.comments.filter((comment) => comment.postId === id)

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const field = event.currentTarget.querySelector('textarea')!
    const found = validateComment(field.value)
    setError(found)
    if (found) {
      field.focus()
      return
    }
    const comment = { id: crypto.randomUUID(), postId: id, text: field.value, at: new Date().toISOString() }
    if (change((current) => addComment(current, comment))) setWriting(false)
  }

  return (
    <article aria-label={title} className="border-t-2 border-ink pt-4 pb-8">
      <h3 className="text-xl font-bold break-words">{title}</h3>
      <p className="text-sm text-muted">{byline}</p>
      <p className="mt-3 max-w-[65ch] break-words whitespace-pre-line">{text}</p>

      {samples.length + own.length > 0 && (
        <ul className="mt-5 max-w-[60ch] space-y-3 border-l-2 border-ink/25 pl-4" aria-label="Bình luận">
          {samples.map((comment) => (
            <li key={comment.text}>
              <span className="font-bold">{comment.author}</span> <span className="text-sm text-muted">(mẫu)</span>
              <p>{comment.text}</p>
            </li>
          ))}
          {own.map((comment) => (
            <li key={comment.id}>
              <span className="font-bold">Bạn</span>
              <p className="break-words whitespace-pre-line">{comment.text}</p>
              <button
                type="button"
                className={`${textButton} text-sm`}
                aria-label={`Xóa bình luận: ${comment.text.slice(0, 40)}`}
                onClick={() => change((current) => removeComment(current, comment.id))}
              >
                Xóa
              </button>
            </li>
          ))}
        </ul>
      )}

      {isWriting ? (
        <form noValidate onSubmit={submit} className="mt-4 max-w-[60ch]">
          <label className="font-medium">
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
            <button type="submit" className="text-link">
              Lưu bình luận
            </button>
            <button
              type="button"
              className={textButton}
              onClick={() => {
                setWriting(false)
                setError('')
              }}
            >
              Bỏ
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-2 flex gap-6">
          {canComment && (
            <button type="button" className={textButton} aria-label={`Bình luận bài ${title}`} onClick={() => setWriting(true)}>
              Bình luận
            </button>
          )}
          {onRemove && (
            <button type="button" className={textButton} aria-label={`Xóa bài ${title}`} onClick={onRemove}>
              Xóa bài
            </button>
          )}
        </div>
      )}
    </article>
  )
}
