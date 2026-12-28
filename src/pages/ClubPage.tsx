import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PostForm } from '../components/club/PostForm'
import { PostItem } from '../components/club/PostItem'
import { Dialog } from '../components/ui/Dialog'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { clubs } from '../data/clubs'
import { useClubNotes } from '../hooks/useClubNotes'
import { isRemote } from '../lib/supabase'
import { formatDate } from '../services/accounts'
import { findClub, nextEvent, removePost, toggleEvent, type Post } from '../services/club'

const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })

export function ClubPage() {
  const { state, status } = useShop()
  const { notes, change } = useClubNotes()
  const [params, setParams] = useSearchParams()
  const [removing, setRemoving] = useState<Post | null>(null)
  const club = findClub(params.get('nhom'))
  const signedIn = state.accountId !== null
  const event = nextEvent(club, new Date())
  const isGoing = notes.events.includes(event.key)
  const own = notes.posts.filter((post) => post.clubId === club.id)

  return (
    <section className="container-page pt-10 pb-24">
      <title>Câu lạc bộ | BookWorld</title>
      <meta name="description" content="Ba câu lạc bộ đọc sách minh họa: viết bài, bình luận và đăng ký buổi đọc chung." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Câu lạc bộ
      </h1>
      <p className="mt-4 max-w-[62ch] text-lg">
        Các câu lạc bộ, bài viết và buổi đọc có sẵn ở đây là dữ liệu minh họa, không phải người thật.{' '}
        <strong>Những gì bạn viết chỉ lưu trên trình duyệt này</strong>: người khác không thấy, và mở máy khác sẽ không có.
        {isRemote && ' Đăng xuất vẫn giữ lại; xóa tài khoản trên trình duyệt này thì xóa luôn.'}
      </p>

      <div role="group" aria-label="Chọn câu lạc bộ" className="mt-8 flex flex-wrap gap-x-8 gap-y-1 text-xl font-bold">
        {clubs.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === club.id}
            className="min-h-11 text-left hover:underline"
            onClick={() => setParams({ nhom: id }, { replace: true, preventScrollReset: true })}
          >
            <span className={`px-1 ${id === club.id ? 'highlight-mark' : ''}`}>{name}</span>
          </button>
        ))}
      </div>

      {/* Keyed, so text being written or a message never carries over to another club. */}
      <div key={club.id} className="mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0">
          <h2 className="text-3xl font-extrabold tracking-tight">{club.name}</h2>
          <p className="mt-2 mb-8 max-w-[60ch] text-lg">{club.description}</p>
          {own.map((post) => (
            <PostItem
              key={post.id}
              {...post}
              byline={`Bạn viết ngày ${formatDate(post.at)}`}
              canComment
              onRemove={() => setRemoving(post)}
            />
          ))}
          {club.posts.map(({ id, author, title, text, comments }) => (
            <PostItem
              key={id}
              id={id}
              title={title}
              text={text}
              byline={`${author} (bài mẫu)`}
              samples={comments}
              canComment={signedIn}
            />
          ))}
        </div>

        <div className="space-y-12 lg:row-start-1 lg:col-start-2">
          <div className="bg-indigo p-6 text-paper" data-theme="dark">
            <h3 className="text-2xl font-extrabold tracking-tight">Buổi đọc tới</h3>
            <p className="mt-3 text-lg font-bold">{club.event.title}</p>
            <p>
              <span className="inline-block first-letter:uppercase">{weekday.format(new Date(event.date))}</span>{' '}
              {formatDate(event.date)}, lúc {club.event.time}. {club.event.place}.
            </p>
            <p className="mt-2 text-sm text-soft">Buổi đọc minh họa, không diễn ra thật.</p>
            {signedIn && (
              <button
                type="button"
                className="text-link mt-3"
                onClick={() => change((current) => toggleEvent(current, event.key, new Date()))}
              >
                {isGoing ? 'Hủy đăng ký' : 'Đăng ký tham gia'}
              </button>
            )}
            <p role="status" className="min-h-6 font-medium">
              {isGoing && 'Bạn đã đăng ký buổi này.'}
            </p>
          </div>

          {signedIn ? (
            <PostForm clubId={club.id} />
          ) : (
            status !== 'loading' && (
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight">Tham gia</h3>
                <p className="mt-2">Có tài khoản thì viết bài, bình luận và đăng ký buổi đọc được. Mọi gói đều dùng được.</p>
                <Link to="/account" className="button mt-4">
                  <span className="bw-fold">{isRemote ? 'Đăng nhập để viết' : 'Chọn tài khoản demo'}</span>
                </Link>
              </div>
            )
          )}

          <div>
            <h3 className="text-2xl font-extrabold tracking-tight">Sách của nhóm</h3>
            <ul className="mt-2">
              {club.bookIds.map((id) => {
                const book = findBook(id)
                if (!book || book.hidden) return null
                return (
                  <li key={id}>
                    <Link to={`/store/${id}`} className="inline-flex min-h-11 items-center gap-1 hover:underline">
                      <span className="font-bold">{book.title}</span>
                      <span className="text-muted">{book.author}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>

      <Dialog open={removing !== null} onClose={() => setRemoving(null)} labelledBy="remove-post-title" className="modal">
        {removing && (
          <div className="p-6">
            <h2 id="remove-post-title" className="text-2xl font-extrabold tracking-tight">
              Xóa bài viết này?
            </h2>
            <p className="mt-3 break-words">“{removing.title}” và các bình luận bên dưới sẽ mất hẳn, không lấy lại được.</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                className="button"
                onClick={() => {
                  change((current) => removePost(current, removing.id))
                  setRemoving(null)
                }}
              >
                <span className="bw-fold">Xóa bài viết</span>
              </button>
              <button type="button" className="text-link" onClick={() => setRemoving(null)}>
                Giữ lại
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  )
}
