import { useState } from 'react'
import { useClubNotes } from '../../hooks/useClubNotes'
import { addPost, MAX_POST, MAX_TITLE, validatePost, type PostErrors } from '../../services/club'

export function PostForm({ clubId }: { clubId: string }) {
  const { change } = useClubNotes()
  const [errors, setErrors] = useState<PostErrors>({})
  const [status, setStatus] = useState('')

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const post = { title: String(data.get('title')), text: String(data.get('text')) }
    const found = validatePost(post)
    setErrors(found)
    setStatus('')
    const [firstWrong] = Object.keys(found)
    if (firstWrong) {
      form.querySelector<HTMLElement>(`[name=${firstWrong}]`)!.focus()
      return
    }
    if (!change((notes) => addPost(notes, { ...post, clubId, id: crypto.randomUUID(), at: new Date().toISOString() }))) return
    form.reset()
    setStatus('Đã lưu bài viết trên trình duyệt này.')
  }

  const invalid = (name: keyof PostErrors) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `post-${name}-error` : undefined,
  })
  const error = (name: keyof PostErrors) =>
    errors[name] && (
      <p id={`post-${name}-error`} className="mt-1 text-sm font-medium text-error">
        {errors[name]}
      </p>
    )

  return (
    <form noValidate onSubmit={submit}>
      <h3 className="text-2xl font-extrabold tracking-tight">Viết bài</h3>
      <label className="mt-4 block font-medium">
        Tiêu đề
        <input name="title" maxLength={MAX_TITLE} autoComplete="off" className="field mt-1" {...invalid('title')} />
      </label>
      {error('title')}
      <label className="mt-4 block font-medium">
        Nội dung
        <textarea name="text" rows={5} maxLength={MAX_POST} className="field mt-1" {...invalid('text')} />
      </label>
      {error('text')}
      <button type="submit" className="button mt-5">
        <span className="bw-fold">Lưu bài viết</span>
      </button>
      <p role="status" className="mt-2 min-h-6 font-medium">
        {status}
      </p>
    </form>
  )
}
