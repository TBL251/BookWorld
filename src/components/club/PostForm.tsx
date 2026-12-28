import { useState } from 'react'
import { isRemote } from '../../lib/supabase'
import { MAX_POST, MAX_TITLE, validatePost, type PostErrors } from '../../services/club'
import { NameField } from './NameField'

interface PostFormProps {
  /** Given when an existing post is changed. */
  post?: { title: string; text: string }
  /** Shown online, where others read it. Not when changing a post: the name stays. */
  name?: string
  onName?: (name: string) => void
  onSave: (input: { title: string; text: string }) => Promise<string>
  onCancel?: () => void
}

export function PostForm({ post, name, onName, onSave, onCancel }: PostFormProps) {
  const [errors, setErrors] = useState<PostErrors>({})
  const [failed, setFailed] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const prefix = post ? 'edit' : 'post'

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const input = { title: String(data.get('title')), text: String(data.get('text')) }
    const found = validatePost(input)
    setErrors(found)
    setStatus('')
    setFailed('')
    const [firstWrong] = Object.keys(found)
    if (firstWrong) {
      form.querySelector<HTMLElement>(`[name=${firstWrong}]`)!.focus()
      return
    }
    setBusy(true)
    const problem = await onSave(input)
    setBusy(false)
    if (problem) return setFailed(problem)
    if (post) return
    form.reset()
    setStatus(isRemote ? 'Đã đăng bài viết.' : 'Đã lưu bài viết trên trình duyệt này.')
  }

  const invalid = (field: keyof PostErrors) => ({
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `${prefix}-${field}-error` : undefined,
  })
  const error = (field: keyof PostErrors) =>
    errors[field] && (
      <p id={`${prefix}-${field}-error`} className="mt-1 text-sm font-medium text-error">
        {errors[field]}
      </p>
    )

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      {!post && <h3 className="text-2xl font-extrabold tracking-tight">Viết bài</h3>}
      {name !== undefined && onName && <NameField name={name} onName={onName} />}
      <label className="mt-4 block font-medium">
        Tiêu đề
        <input name="title" defaultValue={post?.title} maxLength={MAX_TITLE} autoComplete="off" className="field mt-1" {...invalid('title')} />
      </label>
      {error('title')}
      <label className="mt-4 block font-medium">
        Nội dung
        <textarea name="text" defaultValue={post?.text} rows={5} maxLength={MAX_POST} className="field mt-1" {...invalid('text')} />
      </label>
      {error('text')}
      {failed && (
        <p role="alert" className="mt-2 font-medium text-error">
          {failed}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="submit" className="button" disabled={busy}>
          <span className="bw-fold">{post ? 'Lưu thay đổi' : isRemote ? 'Đăng bài' : 'Lưu bài viết'}</span>
        </button>
        {onCancel && (
          <button type="button" className="text-link" onClick={onCancel}>
            Bỏ
          </button>
        )}
      </div>
      {!post && (
        <p role="status" className="mt-2 min-h-6 font-medium">
          {status}
        </p>
      )}
    </form>
  )
}
