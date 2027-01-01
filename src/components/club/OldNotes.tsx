import { useState } from 'react'
import type { Club } from '../../data/clubs'
import type { ClubStore } from '../../hooks/useClub'
import { useClubNotes } from '../../hooks/useClubNotes'
import { removeComment, removePost } from '../../services/club'
import { NameField } from './NameField'

interface OldNotesProps {
  club: Club
  store: ClubStore
  name: string
  onName: (name: string) => void
}

/**
 * What people wrote while clubs were kept in the browser. The page promised that nobody else would see it, so it is
 * published only when they ask, one by one.
 */
export function OldNotes({ club, store, name, onName }: OldNotesProps) {
  const { notes, change } = useClubNotes()
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const posts = notes.posts.filter((post) => post.clubId === club.id)
  const comments = notes.comments.flatMap((comment) => {
    const post = club.posts.find((item) => item.id === comment.postId)
    return post ? [{ ...comment, title: `Bình luận bài “${post.title}”` }] : []
  })
  if (posts.length + comments.length === 0) return null

  const publish = async (action: Promise<string>, forget: () => void) => {
    setSending(true)
    const problem = await action
    setSending(false)
    setError(problem)
    if (!problem) forget()
  }
  const items = [
    ...posts.map((post) => ({
      ...post,
      publish: () => publish(store.post({ name, title: post.title, text: post.text }), () => change((current) => removePost(current, post.id))),
      forget: () => change((current) => removePost(current, post.id)),
    })),
    ...comments.map((comment) => ({
      ...comment,
      publish: () => publish(store.comment(comment.postId, true, { name, text: comment.text }), () => change((current) => removeComment(current, comment.id))),
      forget: () => change((current) => removeComment(current, comment.id)),
    })),
  ]

  return (
    <div>
      <h3 className="text-2xl font-extrabold tracking-tight">Còn trong trình duyệt này</h3>
      <p className="mt-2">Bạn viết những phần này khi câu lạc bộ chưa dùng chung. Chỉ mình bạn thấy, tới khi bạn đăng.</p>
      <NameField name={name} onName={onName} />
      <p role="alert" className="mt-2 font-medium text-error empty:hidden">
        {error}
      </p>
      <ul className="mt-3 divide-y divide-ink/20">
        {items.map((item) => (
          <li key={item.id} className="py-3">
            <p className="font-bold break-words">{item.title}</p>
            <p className="line-clamp-3 break-words whitespace-pre-line">{item.text}</p>
            <div className="flex flex-wrap gap-x-6">
              <button type="button" className="text-link" disabled={sending} aria-label={`Đăng lên câu lạc bộ: ${item.title}`} onClick={() => void item.publish()}>
                Đăng lên câu lạc bộ
              </button>
              <button type="button" className="min-h-11 underline underline-offset-4" aria-label={`Xóa khỏi trình duyệt: ${item.title}`} onClick={item.forget}>
                Xóa
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
