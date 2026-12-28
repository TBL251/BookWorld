import { useState } from 'react'
import { clubs } from '../../data/clubs'
import { useAdminData } from '../../hooks/useAdminData'
import { formatDate } from '../../services/accounts'
import { callAdmin } from '../../services/admin'
import { LoadState } from './LoadState'

interface ClubItem {
  kind: 'post' | 'comment'
  id: string
  club: string | null
  name: string
  title: string | null
  text: string
  at: string
  hidden: boolean
  reports: number
  /** Reported, and no admin has decided yet. */
  waiting: boolean
  banned: boolean
}

const button = 'min-h-11 min-w-11 font-medium underline underline-offset-4'

export function AdminClubs() {
  const { data: items, error, reload } = useAdminData<ClubItem[]>('admin_club_items')
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState('')

  if (!items) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải câu lạc bộ…</p>

  const act = async (name: 'admin_hide_club_item' | 'admin_ban_club_writer', args: Record<string, unknown>, done: string) => {
    const result = await callAdmin(name, args)
    setFailed(result.error ?? '')
    setStatus(result.error ? '' : done)
    await reload()
  }
  const waiting = items.filter((item) => item.waiting).length

  return (
    <>
      <LoadState error={error || failed} onRetry={reload} />
      <p className="mt-6 text-lg font-bold">{waiting > 0 ? `${waiting} nội dung bị báo cáo đang chờ bạn xem.` : 'Không có báo cáo nào đang chờ.'}</p>
      <p role="status" className="min-h-6 font-medium">
        {status}
      </p>
      {items.length === 0 ? (
        <p className="text-lg">Chưa ai viết gì trong câu lạc bộ.</p>
      ) : (
        <ul className="mt-2 border-t-2 border-ink">
          {items.map((item) => {
            const label = item.kind === 'post' ? `bài “${item.title}”` : `bình luận của ${item.name}`
            const target = { p_kind: item.kind, p_id: item.id }
            return (
              <li key={item.id} className="flex flex-wrap items-baseline gap-x-8 gap-y-1 border-b border-ink/15 py-4">
                <div className={`min-w-0 flex-1 basis-72 ${item.hidden ? 'text-muted' : ''}`}>
                  <p className="font-bold break-words">
                    {item.waiting && <span className="highlight-mark mr-2 px-1">{item.reports} báo cáo</span>}
                    {item.title ?? 'Bình luận'}
                    {item.hidden && ' (đang ẩn)'}
                  </p>
                  <p className="text-sm text-muted">
                    {item.name}, {formatDate(item.at)}
                    {item.club && `, ${clubs.find((club) => club.id === item.club)?.name}`}
                    {item.banned && ', đang bị khóa quyền viết'}
                  </p>
                  <p className="mt-1 max-w-[43.9em] break-words whitespace-pre-line">{item.text}</p>
                </div>
                <div className="flex flex-wrap gap-x-6">
                  {item.waiting && !item.hidden && (
                    <button type="button" className={button} aria-label={`Giữ ${label}`} onClick={() => void act('admin_hide_club_item', { ...target, p_hidden: false }, `Đã giữ ${label}.`)}>
                      Giữ lại
                    </button>
                  )}
                  <button
                    type="button"
                    className={button}
                    aria-label={`${item.hidden ? 'Hiện lại' : 'Ẩn'} ${label}`}
                    onClick={() => void act('admin_hide_club_item', { ...target, p_hidden: !item.hidden }, `Đã ${item.hidden ? 'hiện lại' : 'ẩn'} ${label}.`)}
                  >
                    {item.hidden ? 'Hiện lại' : 'Ẩn'}
                  </button>
                  <button
                    type="button"
                    className={button}
                    aria-label={`${item.banned ? 'Mở khóa' : 'Khóa'} người viết ${label}`}
                    onClick={() =>
                      void act('admin_ban_club_writer', { ...target, p_banned: !item.banned }, item.banned ? `Đã mở khóa cho ${item.name}.` : `Đã khóa quyền viết của ${item.name}.`)
                    }
                  >
                    {item.banned ? 'Mở khóa người viết' : 'Khóa người viết'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
