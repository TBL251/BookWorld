import { useState } from 'react'
import { useShop } from '../../context/shop'
import { catalogue } from '../../data/books'
import { useAdminData } from '../../hooks/useAdminData'
import { useCatalogue } from '../../hooks/useCatalogue'
import { useFirstField } from '../../hooks/useFirstField'
import { useTiers } from '../../hooks/useStorefront'
import { callAdmin, fromVietnamField, toVietnamField, type AdminFlashSale } from '../../services/admin'
import { normalizeText } from '../../services/books'
import { availableCopies } from '../../services/orders'
import { formatPrice } from '../../services/pricing'
import { earlyInWords } from '../../services/tiers'
import { Dialog } from '../ui/Dialog'
import { LoadState } from './LoadState'

const statuses = { planned: 'Sắp mở', early: 'Trong giờ mở sớm', running: 'Đang chạy', ended: 'Đã kết thúc', stopped: 'Đã dừng' }
const isLive = ({ status }: AdminFlashSale) => status === 'running' || status === 'early'
const moment = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })
const period = ({ startsAt, endsAt }: AdminFlashSale) => `${moment.format(new Date(startsAt))} tới ${moment.format(new Date(endsAt))}`

export function AdminFlashSales() {
  const { refresh } = useShop()
  const { data: sales, error, reload } = useAdminData<AdminFlashSale[]>('admin_flash_sales')
  /** What the form begins with. Null on a narrow screen hides it. */
  const [form, setForm] = useState<SaleSource | null>(null)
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
    setForm((current) => (current?.kind === 'edit' && current.sale.id === sale.id ? null : current))
    await changed(`Đã dừng đợt ${sale.title}.`)
  }

  if (!sales) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải các đợt sale…</p>

  return (
    <div className="mt-8 grid gap-x-16 gap-y-14 lg:grid-cols-2">
      <div>
        <LoadState error={error} onRetry={reload} />
        <p role="status" className="min-h-6 font-medium">
          {status}
        </p>
        <p role="alert" className="font-medium text-error empty:hidden">
          {failed}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 className="text-2xl font-extrabold tracking-tight">Các đợt</h2>
          <button type="button" className="text-link lg:hidden" onClick={() => setForm({ kind: 'new' })}>
            Mở đợt mới
          </button>
        </div>
        {sales.length === 0 && <p className="mt-3">Chưa có đợt nào.</p>}
        <ul className="mt-3 border-t-2 border-ink">
          {/* The one that may have to be stopped comes first. */}
          {[...sales].sort((a, b) => Number(isLive(b)) - Number(isLive(a))).map((sale) => (
            <li key={sale.id} className="border-b border-ink/15 py-4">
              <article aria-label={sale.title}>
                <h3 className="text-xl font-extrabold">
                  <span className={isLive(sale) ? 'highlight-mark px-1' : ''}>{sale.title}</span>
                </h3>
                <p>
                  <strong>{statuses[sale.status]}</strong>, {period(sale)}
                </p>
                <div className="flex gap-x-6">
                  {sale.status === 'planned' && (
                    <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Sửa đợt ${sale.title}`} onClick={() => setForm({ kind: 'edit', sale })}>
                      Sửa
                    </button>
                  )}
                  <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Nhân bản đợt ${sale.title}`} onClick={() => setForm({ kind: 'copy', sale })}>
                    Nhân bản
                  </button>
                  {sale.status !== 'ended' && sale.status !== 'stopped' && (
                    <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Dừng đợt ${sale.title}`} onClick={() => setStopping(sale)}>
                      Dừng
                    </button>
                  )}
                </div>
                <ul className="text-sm">
                  {sale.items.map((item) => (
                    <li key={item.bookId}>
                      {item.title}: {formatPrice(item.price)} (giá thường {formatPrice(item.listPrice)}), đã bán {item.sold} trên {item.slots} suất, mỗi người {item.perUserLimit}
                    </li>
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ul>
      </div>
      <div className={form ? 'max-lg:order-first' : 'max-lg:hidden'}>
        <SaleForm
          key={`${form?.kind}-${form && 'sale' in form ? form.sale.id : ''}-${round}`}
          source={form}
          onCancel={() => setForm(null)}
          onSaved={async (title) => {
            setFailed('')
            setForm(null)
            setRound((current) => current + 1)
            await changed(`Đã lưu đợt ${title}.`)
          }}
        />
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
  /** As typed. It names a book of the catalogue once it is complete. */
  book: string
  price: string
  slots: string
  perUserLimit: string
}
const emptyRow = (key: number): Row => ({ key, book: '', price: '', slots: '', perUserLimit: '2' })

/** A new sale, one that is changed, or a new one with the books of another. */
type SaleSource = { kind: 'new' } | { kind: 'edit' | 'copy'; sale: AdminFlashSale }
const isSameBook = (typed: string, title: string) => normalizeText(typed) === normalizeText(title)

interface SaleFormProps {
  /** Null while nobody has asked for the form, which a wide screen shows all the same. */
  source: SaleSource | null
  onCancel: () => void
  onSaved: (title: string) => Promise<void>
}

function SaleForm({ source, onCancel, onSaved }: SaleFormProps) {
  const from = source && source.kind !== 'new' ? source.sale : null
  /** The sale that is changed. A copy is a new one. */
  const sale = source?.kind === 'edit' ? source.sale : null
  const { state } = useShop()
  const first = useFirstField(source !== null)
  const books = useCatalogue()
  /** The tiers that get in before the others, the first one first. */
  const early = useTiers().filter(({ earlyMinutes }) => earlyMinutes > 0).sort((a, b) => b.earlyMinutes - a.earlyMinutes)
  const [title, setTitle] = useState(from?.title ?? '')
  const [starts, setStarts] = useState(sale ? toVietnamField(sale.startsAt) : '')
  const [ends, setEnds] = useState(sale ? toVietnamField(sale.endsAt) : '')
  const [rows, setRows] = useState<Row[]>(
    () => from?.items.map((item, key) => ({ key, book: item.title, price: String(item.price), slots: String(item.slots), perUserLimit: String(item.perUserLimit) })) ?? [emptyRow(0)],
  )
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  /** Whether the first tier gets in as soon as this is saved. */
  const [soon, setSoon] = useState(false)
  const change = (key: number, changes: Partial<Row>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)))

  /** Hidden ones as well, to say which one has to be replaced. */
  const bookOf = (row: Row) => catalogue.find((book) => isSameBook(row.book, book.title))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const unknown = rows.find((row) => row.book.trim() && !bookOf(row))
    const isWhole = (text: string) => /^[1-9]\d*$/.test(text.trim())
    // The database checks the rest: prices, stock and other sales.
    const wrong = !title.trim()
      ? 'Nhập tên đợt.'
      : !ends
        ? 'Chọn giờ kết thúc.'
        : rows.some((row) => !row.book.trim())
          ? 'Chọn sách ở mỗi dòng, hoặc bỏ dòng trống.'
          : unknown
            ? `Không có sách tên “${unknown.book.trim()}”. Chọn trong các gợi ý.`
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
        items: rows.map((row) => ({ bookId: bookOf(row)!.id, price: Number(row.price), slots: Number(row.slots), perUserLimit: Number(row.perUserLimit) })),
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
        Giờ Việt Nam. Mỗi lúc chỉ có một đợt, dài tối đa 7 ngày.
        {early.length > 0 &&
          ` ${early.map((tier, index) => `${tier.name} ${index === 0 ? 'vào sớm ' : ''}${earlyInWords(tier)}`).join(', ')}, mua tối đa nửa số suất. Từ ${earlyInWords(early[0])} trước giờ mở, đợt chỉ dừng được.`}
      </p>
      <label className="mt-4 block font-medium">
        Tên đợt
        <input className="field mt-1 scroll-mt-32" maxLength={80} ref={first} value={title} onChange={(event) => setTitle(event.target.value)} />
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
              setSoon(wait > 0 && wait <= (early[0]?.earlyMinutes ?? 0) * 60_000)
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
      <datalist id="sale-books">
        {books
          .filter((book) => !rows.some((row) => isSameBook(row.book, book.title)))
          .map(({ id, title }) => (
            <option key={id} value={title} />
          ))}
      </datalist>
      {rows.map((row, index) => {
        const book = bookOf(row)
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
              <input className="field mt-1" list="sale-books" autoComplete="off" placeholder="Gõ vài chữ của tên sách" value={row.book} onChange={(event) => change(row.key, { book: event.target.value })} />
            </label>
            {book?.hidden ? (
              <p className="mt-1 text-sm font-medium text-error">{book.title} đang ẩn khỏi cửa hàng. Chọn cuốn khác hoặc bỏ dòng này.</p>
            ) : (
              book && (
                <p className="mt-1 text-sm text-muted">
                  Giá thường {formatPrice(book.price)}, còn {availableCopies(state, book.id)} cuốn
                </p>
              )
            )}
            <div className="mt-3 grid grid-cols-3 gap-3">
              {number('price', 'Giá sale (đồng)')}
              {number('slots', 'Số suất')}
              {number('perUserLimit', 'Mỗi người tối đa')}
            </div>
            {rows.length > 1 && (
              <button type="button" className="text-link" onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}>
                Bỏ {book?.title ?? `dòng ${index + 1}`}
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
        {source && (
          <button type="button" className="text-link" onClick={onCancel}>
            {sale ? 'Thôi sửa' : 'Đóng'}
          </button>
        )}
      </div>
    </form>
  )
}
