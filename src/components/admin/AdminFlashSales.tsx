import { useState } from 'react'
import { useShop } from '../../context/shop'
import { findTier } from '../../data/membership'
import { useAdminData } from '../../hooks/useAdminData'
import { useCatalogue } from '../../hooks/useCatalogue'
import { callAdmin, fromVietnamField, toVietnamField, type AdminFlashSale } from '../../services/admin'
import { availableCopies } from '../../services/orders'
import { formatPrice } from '../../services/pricing'
import { earlyInWords } from '../../services/tiers'
import { Dialog } from '../ui/Dialog'
import { LoadState } from './LoadState'

const statuses = { planned: 'Sắp mở', early: 'Trong giờ mở sớm', running: 'Đang chạy', ended: 'Đã kết thúc', stopped: 'Đã dừng' }
const moment = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })
const period = ({ startsAt, endsAt }: AdminFlashSale) => `${moment.format(new Date(startsAt))} tới ${moment.format(new Date(endsAt))}`

export function AdminFlashSales() {
  const { refresh } = useShop()
  const { data: sales, error, reload } = useAdminData<AdminFlashSale[]>('admin_flash_sales')
  const [editing, setEditing] = useState<AdminFlashSale | null>(null)
  const [stopping, setStopping] = useState<AdminFlashSale | null>(null)
  /** Changes after each save, to start the form over. */
  const [round, setRound] = useState(0)
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState('')

  const changed = async (message: string) => {
    setStatus(message)
    // The shop of this tab shows the sale too.
    await Promise.all([reload(), refresh()])
  }
  const stop = async (sale: AdminFlashSale) => {
    setStopping(null)
    setStatus('')
    setFailed('')
    const result = await callAdmin('admin_stop_flash_sale', { p_id: sale.id })
    if (result.error !== null) {
      setFailed(result.error)
      return
    }
    setEditing((current) => (current?.id === sale.id ? null : current))
    await changed(`Đã dừng đợt ${sale.title}.`)
  }

  if (!sales) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải các đợt sale…</p>

  return (
    <div className="mt-8 grid gap-x-16 gap-y-14 lg:grid-cols-2">
      <SaleForm
        key={`${editing?.id ?? 'new'}-${round}`}
        sale={editing}
        onCancel={() => setEditing(null)}
        onSaved={async (title) => {
          setFailed('')
          setEditing(null)
          setRound((current) => current + 1)
          await changed(`Đã lưu đợt ${title}.`)
        }}
      />
      <div>
        <LoadState error={error} onRetry={reload} />
        <p role="status" className="min-h-6 font-medium">
          {status}
        </p>
        <p role="alert" className="font-medium text-error empty:hidden">
          {failed}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight">Các đợt</h2>
        {sales.length === 0 && <p className="mt-3">Chưa có đợt nào.</p>}
        <ul className="mt-3 border-t-2 border-ink">
          {sales.map((sale) => (
            <li key={sale.id} className="border-b border-ink/15 py-4">
              <article aria-label={sale.title}>
                <h3 className="text-xl font-extrabold">
                  <span className={sale.status === 'running' || sale.status === 'early' ? 'highlight-mark px-1' : ''}>{sale.title}</span>
                </h3>
                <p>
                  <strong>{statuses[sale.status]}</strong>, {period(sale)}
                </p>
                <ul className="mt-2 text-sm">
                  {sale.items.map((item) => (
                    <li key={item.bookId}>
                      {item.title}: {formatPrice(item.price)} (giá thường {formatPrice(item.listPrice)}), đã bán {item.sold} trên {item.slots} suất, mỗi người {item.perUserLimit}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-x-6">
                  {sale.status === 'planned' && (
                    <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Sửa đợt ${sale.title}`} onClick={() => setEditing(sale)}>
                      Sửa
                    </button>
                  )}
                  {sale.status !== 'ended' && sale.status !== 'stopped' && (
                    <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Dừng đợt ${sale.title}`} onClick={() => setStopping(sale)}>
                      Dừng
                    </button>
                  )}
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
      <Dialog open={stopping !== null} onClose={() => setStopping(null)} labelledBy="stop-title" className="modal">
        <div className="p-6">
          <h2 id="stop-title" className="text-2xl font-extrabold tracking-tight">
            Dừng đợt {stopping?.title}?
          </h2>
          <p className="mt-3">Sách trở về giá thường ngay. Đơn đã đặt giữ giá sale. Đợt đã dừng không mở lại được.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="button" className="button" onClick={() => stopping && void stop(stopping)}>
              <span className="bw-fold">Dừng đợt này</span>
            </button>
            <button type="button" className="text-link" onClick={() => setStopping(null)}>
              Để chạy tiếp
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}

interface Row {
  /** Only for React: rows have no other identity while they are being filled in. */
  key: number
  bookId: string
  price: string
  slots: string
  perUserLimit: string
}
const emptyRow = (key: number): Row => ({ key, bookId: '', price: '', slots: '', perUserLimit: '2' })

interface SaleFormProps {
  sale: AdminFlashSale | null
  onCancel: () => void
  onSaved: (title: string) => Promise<void>
}

function SaleForm({ sale, onCancel, onSaved }: SaleFormProps) {
  const { state } = useShop()
  const books = useCatalogue()
  const [title, setTitle] = useState(sale?.title ?? '')
  const [starts, setStarts] = useState(sale ? toVietnamField(sale.startsAt) : '')
  const [ends, setEnds] = useState(sale ? toVietnamField(sale.endsAt) : '')
  const [rows, setRows] = useState<Row[]>(
    () => sale?.items.map((item, key) => ({ key, bookId: item.bookId, price: String(item.price), slots: String(item.slots), perUserLimit: String(item.perUserLimit) })) ?? [emptyRow(0)],
  )
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  /** Whether Platinum gets in as soon as this is saved. */
  const [soon, setSoon] = useState(false)
  const change = (key: number, changes: Partial<Row>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const isWhole = (text: string) => /^[1-9]\d*$/.test(text.trim())
    // The database checks the rest: prices, stock and other sales.
    const wrong = !title.trim()
      ? 'Nhập tên đợt.'
      : !ends
        ? 'Chọn giờ kết thúc.'
        : rows.some(({ bookId }) => !bookId)
          ? 'Chọn sách ở mỗi dòng, hoặc bỏ dòng trống.'
          : rows.some((row) => ![row.price, row.slots, row.perUserLimit].every(isWhole))
            ? 'Giá sale, số suất và giới hạn mỗi người là số nguyên dương.'
            : ''
    setError(wrong)
    if (wrong) return
    setSending(true)
    const result = await callAdmin('admin_save_flash_sale', {
      p_sale: {
        id: sale?.id ?? null,
        title: title.trim(),
        startsAt: fromVietnamField(starts),
        endsAt: fromVietnamField(ends),
        items: rows.map((row) => ({ bookId: row.bookId, price: Number(row.price), slots: Number(row.slots), perUserLimit: Number(row.perUserLimit) })),
      },
    })
    setSending(false)
    if (result.error !== null) setError(result.error)
    else await onSaved(title.trim())
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <h2 className="text-2xl font-extrabold tracking-tight">{sale ? `Sửa đợt ${sale.title}` : 'Mở đợt flash sale'}</h2>
      <p className="mt-2 text-muted">
        Giờ Việt Nam. Mỗi lúc chỉ có một đợt, dài tối đa 7 ngày. Platinum vào sớm {earlyInWords(findTier('platinum'))}, Gold {earlyInWords(findTier('gold'))}, mua tối đa nửa số
        suất. Từ {earlyInWords(findTier('platinum'))} trước giờ mở, đợt chỉ dừng được.
      </p>
      <label className="mt-4 block font-medium">
        Tên đợt
        <input className="field mt-1" maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="font-medium">
          Bắt đầu (để trống nếu mở ngay)
          <input
            type="datetime-local"
            className="field mt-1"
            value={starts}
            onChange={(event) => {
              setStarts(event.target.value)
              const wait = Date.parse(fromVietnamField(event.target.value) ?? '') - Date.now()
              setSoon(wait > 0 && wait <= findTier('platinum').earlyMinutes * 60_000)
            }}
          />
        </label>
        <label className="flex flex-col justify-end font-medium">
          Kết thúc
          <input type="datetime-local" className="field mt-1" value={ends} onChange={(event) => setEnds(event.target.value)} />
        </label>
      </div>
      <p role="status" className="mt-3 font-medium empty:hidden">
        {soon && 'Lưu xong là Platinum mua được ngay và không sửa được nữa.'}
      </p>
      {rows.map((row, index) => {
        const book = books.find(({ id }) => id === row.bookId)
        // A book hidden since then is not among them. The database refuses it, so say which one to replace.
        const hidden = book ? undefined : sale?.items.find(({ bookId }) => bookId === row.bookId)
        const number = (name: 'price' | 'slots' | 'perUserLimit', label: string) => (
          <label className="flex flex-col justify-end text-sm font-medium">
            {label}
            <input type="number" inputMode="numeric" min={1} className="field mt-1 text-base" value={row[name]} onChange={(event) => change(row.key, { [name]: event.target.value })} />
          </label>
        )
        return (
          <fieldset key={row.key} className="mt-6 border-t border-ink/15 pt-4">
            <legend className="sr-only">Cuốn {index + 1}</legend>
            <label className="block font-medium">
              Sách
              <select className="field mt-1" value={row.bookId} onChange={(event) => change(row.key, { bookId: event.target.value })}>
                <option value="">Chọn sách</option>
                {hidden && <option value={hidden.bookId}>{hidden.title} (đã ẩn)</option>}
                {books.map(({ id, title }) => (
                  <option key={id} value={id} disabled={id !== row.bookId && rows.some(({ bookId }) => bookId === id)}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            {book && (
              <p className="mt-1 text-sm text-muted">
                Giá thường {formatPrice(book.price)}, còn {availableCopies(state, book.id)} cuốn
              </p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-3">
              {number('price', 'Giá sale (đồng)')}
              {number('slots', 'Số suất')}
              {number('perUserLimit', 'Mỗi người tối đa')}
            </div>
            {rows.length > 1 && (
              <button type="button" className="text-link" onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}>
                Bỏ {(book ?? hidden)?.title ?? `dòng ${index + 1}`}
              </button>
            )}
          </fieldset>
        )
      })}
      <button type="button" className="text-link mt-2" onClick={() => setRows((current) => [...current, emptyRow(Math.max(...current.map(({ key }) => key)) + 1)])}>
        Thêm sách
      </button>
      <p role="alert" className="mt-2 font-medium text-error empty:hidden">
        {error}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <button type="submit" className="button" disabled={sending}>
          <span className="bw-fold">{sending ? 'Đang lưu…' : 'Lưu đợt sale'}</span>
        </button>
        {sale && (
          <button type="button" className="text-link" onClick={onCancel}>
            Thôi sửa
          </button>
        )}
      </div>
    </form>
  )
}
