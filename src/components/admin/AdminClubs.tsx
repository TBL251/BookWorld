import { useState } from 'react'
import { allClubs } from '../../data/clubs'
import { useAdminData } from '../../hooks/useAdminData'
import { formatDate } from '../../services/accounts'
import { callAdmin } from '../../services/admin'
import { Dialog } from '../ui/Dialog'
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

const filters = [
  { id: 'tat-ca', name: 'Tất cả', fits: () => true },
  { id: 'bai', name: 'Bài viết', fits: ({ kind }: ClubItem) => kind === 'post' },
  { id: 'binh-luan', name: 'Bình luận', fits: ({ kind }: ClubItem) => kind === 'comment' },
  { id: 'dang-an', name: 'Đang ẩn', fits: ({ hidden }: ClubItem) => hidden },
  { id: 'bi-khoa', name: 'Người viết bị khóa', fits: ({ banned }: ClubItem) => banned },
]
/** What `admin_club_items` gives at once. */
const MOST = 200

const button = 'min-h-11 min-w-11 font-medium underline underline-offset-4'

export function AdminClubs() {
  const { data: items, error, reload } = useAdminData<ClubItem[]>('admin_club_items')
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState('')
  const [filter, setFilter] = useState(filters[0])
  const [banning, setBanning] = useState<ClubItem | null>(null)

  if (!items) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải câu lạc bộ…</p>

  const act = async (name: 'admin_hide_club_item' | 'admin_ban_club_writer', args: Record<string, unknown>, done: string) => {
    const result = await callAdmin(name, args)
    setFailed(result.error ?? '')
    setStatus(result.error ? '' : done)
    await reload()
  }
  const waiting = items.filter((item) => item.waiting).length
  const listed = items.filter(filter.fits)
  const ban = ({ kind, id, name }: ClubItem, banned: boolean) =>
    act('admin_ban_club_writer', { p_kind: kind, p_id: id, p_banned: banned }, banned ? `Đã khóa quyền viết của ${name}.` : `Đã mở khóa cho ${name}.`)

  return (
    <>
      <LoadState error={error || failed} onRetry={reload} />
      <p className="mt-6 text-lg font-bold">{waiting > 0 ? `${waiting} nội dung bị báo cáo đang chờ bạn xem.` : 'Không có báo cáo nào đang chờ.'}</p>
      <label className="mt-4 block font-medium sm:max-w-64">
        Lọc nội dung
        <select className="field mt-1" value={filter.id} onChange={(event) => setFilter(filters.find(({ id }) => id === event.target.value)!)}>
          {filters.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {items.length >= MOST && <p className="mt-2 text-muted">Chỉ gồm {MOST} nội dung mới nhất và các báo cáo đang chờ.</p>}
      <p role="status" className="mt-3 min-h-6 font-medium">
        {status}
      </p>
      {listed.length === 0 ? (
        <p className="text-lg">{items.length === 0 ? 'Chưa ai viết gì trong câu lạc bộ.' : 'Không có nội dung nào ở mục này.'}</p>
      ) : (
        <ul className="mt-2 border-t-2 border-ink">
          {listed.map((item) => {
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
                    {item.club && `, ${allClubs.find((club) => club.id === item.club)?.name}`}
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
                    onClick={() => (item.banned ? void ban(item, false) : setBanning(item))}
                  >
                    {item.banned ? 'Mở khóa người viết' : 'Khóa người viết'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Dialog open={banning !== null} onClose={() => setBanning(null)} labelledBy="ban-title" className="modal">
        <div className="p-6">
          <h2 id="ban-title" className="text-2xl font-extrabold tracking-tight">
            Khóa quyền viết của {banning?.name}?
          </h2>
          <p className="mt-3">Khóa cho tới khi bạn mở lại. Người này vẫn đọc và mua sách được, nhưng không viết bài hay bình luận được.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className="button"
              onClick={() => {
                setBanning(null)
                void ban(banning!, true)
              }}
            >
              <span className="bw-fold">Khóa người này</span>
            </button>
            <button type="button" className="text-link" onClick={() => setBanning(null)}>
              Không khóa
            </button>
          </div>
        </div>
      </Dialog>
    </>
  )
}
