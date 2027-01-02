import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { OldNotes } from '../components/club/OldNotes'
import { PostForm } from '../components/club/PostForm'
import { PostItem } from '../components/club/PostItem'
import { Dialog } from '../components/ui/Dialog'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import type { Club } from '../data/clubs'
import { useCentred } from '../hooks/useCentred'
import { useClub, type ClubPost } from '../hooks/useClub'
import { useClubs } from '../hooks/useStorefront'
import { isRemote } from '../lib/supabase'
import { formatDate } from '../services/accounts'
import { findClub, nextEvent } from '../services/club'
import { countInWords } from '../services/pricing'
import './ClubPage.css'
import './ClubPage.phone.css'

const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })

export function ClubPage() {
  const [params, setParams] = useSearchParams()
  const clubs = useClubs()
  const club = findClub(params.get('nhom'))
  const choiceRef = useRef<HTMLDivElement>(null)
  useCentred(choiceRef, club.id)

  return (
    <>
      <title>Câu lạc bộ | BookWorld</title>
      <meta name="description" content={`${countInWords(clubs.length)} câu lạc bộ đọc sách: viết bài, bình luận và đăng ký buổi đọc chung.`} />
      <section className="container-page pt-8 pb-8">
        <h1 tabIndex={-1} className="text-display">
          Câu <em className="serif">lạc bộ</em>
        </h1>
        <p className="mt-4 max-w-[41.9em] text-lg">
          {isRemote ? (
            <>
              <strong>Bài viết và bình luận ở đây hiện công khai</strong> với tên bạn tự chọn. Đừng viết số điện thoại, địa chỉ
              hay điều riêng tư. Các bài ghi “bài mẫu” và buổi đọc là minh họa.
            </>
          ) : (
            <>
              Các câu lạc bộ, bài viết và buổi đọc có sẵn ở đây là dữ liệu minh họa, không phải người thật.{' '}
              <strong>Những gì bạn viết chỉ lưu trên trình duyệt này</strong>: người khác không thấy, và mở máy khác sẽ không có.
            </>
          )}
        </p>
        <div ref={choiceRef} role="group" aria-label="Chọn câu lạc bộ" className="club-choice mt-6 flex flex-wrap gap-x-8 gap-y-1 text-xl font-bold">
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
      </section>
      {/* Keyed, so text being written or a message never carries over to another club. */}
      <ClubRoom key={club.id} club={club} />
    </>
  )
}

function ClubRoom({ club }: { club: Club }) {
  const { state, status } = useShop()
  const store = useClub(club)
  const { feed, error, reload } = store
  const [removing, setRemoving] = useState<ClubPost | null>(null)
  const [failed, setFailed] = useState('')
  const [typedName, setName] = useState<string | null>(null)
  /** The post just written, and where to look for it once it is drawn. */
  const [posted, setPosted] = useState<{ title: string } | null>(null)
  const notesRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The newest of their own. It is another one when the posts could not be loaded again.
    const own = notesRef.current!.querySelector<HTMLElement>('[data-mine]')
    if (!posted || own?.getAttribute('aria-label') !== posted.title) return
    own.focus({ preventScroll: true })
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    own.querySelector('h3')!.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' })
  }, [posted])
  const signedIn = state.accountId !== null
  const canWrite = signedIn && feed !== null && !feed.banned
  const event = nextEvent(club, new Date())
  // Only the last word: the whole name in the account is the one for parcels.
  const name = typedName ?? state.account?.profile.name.trim().split(' ').at(-1) ?? ''
  const naming = isRemote ? { name, onName: setName } : {}

  return (
    <section className="club-room" style={{ background: club.background }}>
      <div className="container-page">
        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <div>
            <h2 className="club-name">{club.name}</h2>
            <p className="mt-3 max-w-[40.6em] text-lg">{club.description}</p>
          </div>
          <div className="bg-ink p-6 text-paper" data-theme="dark">
            <h3 className="text-2xl font-extrabold tracking-tight">Buổi đọc tới</h3>
            <p className="mt-3 text-lg font-bold">{club.event.title}</p>
            <p>
              <span className="inline-block first-letter:uppercase">{weekday.format(new Date(event.date))}</span>{' '}
              {formatDate(event.date)}, lúc {club.event.time}. {club.event.place}.
            </p>
            <p className="mt-2 text-sm text-soft">Buổi đọc minh họa, không diễn ra thật.</p>
            {/* The line is there before its number, so nothing below moves when it arrives. */}
            {isRemote && <p className="mt-2 min-h-[1.6em] font-bold">{feed && (feed.attendees > 0 ? `${feed.attendees} người đăng ký` : 'Chưa ai đăng ký')}</p>}
            {signedIn && feed && (
              <button type="button" className="text-link mt-2" onClick={async () => setFailed(await store.attend(!feed.going))}>
                {feed.going ? 'Hủy đăng ký' : 'Đăng ký tham gia'}
              </button>
            )}
            <p role="status" className="min-h-6 font-medium">
              {feed?.going && 'Bạn đã đăng ký buổi này.'}
            </p>
            {failed && (
              <p role="alert" className="font-medium text-highlight">
                {failed}
              </p>
            )}
          </div>
        </div>

        <div className="mt-14 grid items-start gap-x-10 gap-y-12 lg:grid-cols-[2fr_1fr]">
          <div className="min-w-0">
            {error && (
              <p role="alert" className="mb-6 font-bold">
                {error}{' '}
                <button type="button" className="min-h-11 underline" onClick={reload}>
                  Thử lại
                </button>
              </p>
            )}
            {!feed && !error && <p className="mb-6">Đang tải bài viết…</p>}
            <div ref={notesRef} className="club-notes">
              {feed?.posts.map((post) => (
                <PostItem
                  key={post.id}
                  {...post}
                  byline={`${post.mine ? 'Bạn viết' : `${post.name},`} ngày ${formatDate(post.at)}${post.edited ? ', đã sửa' : ''}`}
                  store={store}
                  canWrite={canWrite}
                  {...naming}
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
                  comments={feed?.samples[id] ?? []}
                  store={store}
                  canWrite={canWrite}
                  isSample
                  {...naming}
                />
              ))}
            </div>
          </div>
          <div className="space-y-10">
            {feed?.banned ? (
              <p className="club-note font-bold">Tài khoản này đang bị khóa quyền viết trong câu lạc bộ.</p>
            ) : signedIn ? (
              <div className="club-note">
                <PostForm
                  {...naming}
                  onSave={async (input) => {
                    const problem = await store.post({ name, ...input })
                    if (!problem) setPosted({ title: input.title.trim() })
                    return problem
                  }}
                />
              </div>
            ) : (
              status !== 'loading' && (
                <div className="club-note">
                  <h3 className="text-2xl font-extrabold tracking-tight">Tham gia</h3>
                  <p className="mt-2">Có tài khoản thì viết bài, bình luận và đăng ký buổi đọc được. Mọi gói đều dùng được.</p>
                  <Link to="/account" className="button mt-4">
                    <span className="bw-fold">{isRemote ? 'Đăng nhập để viết' : 'Chọn tài khoản demo'}</span>
                  </Link>
                </div>
              )
            )}
            {isRemote && canWrite && <OldNotes club={club} store={store} name={name} onName={setName} />}
            {isRemote && (
              <details>
                <summary className="min-h-11 cursor-pointer py-2 text-xl font-bold">Nội quy câu lạc bộ</summary>
                <ul className="list-disc space-y-2 pl-5">
                  <li>Nói về sách và chuyện đọc. Không quảng cáo, không đăng lại một bài nhiều lần.</li>
                  <li>Chê sách thì được, công kích người đọc thì không.</li>
                  <li>Không đăng thông tin riêng của mình hay của người khác.</li>
                  <li>Trích sách thì trích ngắn và ghi tên tác giả.</li>
                  <li>Thấy nội dung không ổn, bấm Báo cáo. Ba người báo cáo thì nội dung tạm ẩn, chờ cửa hàng xem.</li>
                  <li>Mỗi ngày viết được tối đa 5 bài và 30 bình luận. Cửa hàng có thể ẩn bài hoặc khóa quyền viết.</li>
                </ul>
              </details>
            )}
            <div>
              <h3 className="text-2xl font-extrabold tracking-tight">Sách của nhóm</h3>
              <ul className="mt-2">
                {club.bookIds.map((id) => {
                  const book = findBook(id)
                  if (!book || book.hidden) return null
                  return (
                    <li key={id}>
                      <Link to={`/store/${id}`} className="inline-flex min-h-11 items-center gap-2 hover:underline">
                        <span className="font-bold">{book.title}</span>
                        <span>{book.author}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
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
                onClick={async () => {
                  setRemoving(null)
                  setFailed(await store.remove('post', removing.id))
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
