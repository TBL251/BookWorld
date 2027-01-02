import { X } from 'lucide-react'
import { useState } from 'react'
import { findBook } from '../../data/books'
import { useCategories, useMoods } from '../../hooks/useStorefront'
import { callAdmin, makeBookId } from '../../services/admin'
import type { Book } from '../../types'
import { BookCover } from '../book/BookCover'

const layouts = [
  { id: 'title', name: 'Chỉ có tên' },
  { id: 'band', name: 'Dải ngang' },
  { id: 'circle', name: 'Hình tròn' },
  { id: 'lines', name: 'Dòng kẻ' },
] as const
/** Pairs already used on the site, readable on each other. */
const palettes = [
  ['#262b63', '#e3ff3b', 'Xanh đậm, chữ vàng chanh'],
  ['#14162b', '#ff7a59', 'Đen, chữ cam'],
  ['#e3ff3b', '#14162b', 'Vàng chanh, chữ đen'],
  ['#ff7a59', '#14162b', 'Cam, chữ đen'],
  ['#c7cbff', '#14162b', 'Tím nhạt, chữ đen'],
  ['#0f5c55', '#e3ff3b', 'Xanh lá đậm, chữ vàng chanh'],
  ['#f7c6d9', '#262b63', 'Hồng, chữ xanh đậm'],
  ['#ffffff', '#0f5c55', 'Trắng, chữ xanh lá đậm'],
] as const

interface BookFormProps {
  /** Null makes a new book. */
  book: Book | null
  onClose: () => void
  onSaved: (message: string) => Promise<void>
}

const blank: Book = {
  id: '',
  title: '',
  author: '',
  description: '',
  category: 'van-hoc',
  mood: 'cham-lai',
  price: 0,
  stock: 0,
  cover: { background: palettes[0][0], foreground: palettes[0][1], layout: 'title' },
}

export function BookForm({ book, onClose, onSaved }: BookFormProps) {
  const [draft, setDraft] = useState<Book>(book ?? blank)
  const [price, setPrice] = useState(book ? String(book.price) : '')
  const [stock, setStock] = useState('0')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const categories = useCategories()
  const moods = useMoods()
  const id = book?.id ?? makeBookId(draft.title)
  const set = (changes: Partial<Book>) => setDraft((current) => ({ ...current, ...changes }))
  const palette = palettes.findIndex(([background, foreground]) => background === draft.cover.background && foreground === draft.cover.foreground)

  const check = () => {
    if (!draft.title.trim()) return 'Nhập tên sách.'
    if (!id) return 'Tên sách cần có chữ cái hoặc số.'
    if (!book && findBook(id)) return 'Đã có sách trùng tên này. Đổi tên, ví dụ thêm số tập.'
    if (!draft.author.trim()) return 'Nhập tác giả.'
    if (!draft.description.trim()) return 'Nhập mô tả.'
    if (!Number.isInteger(Number(price)) || Number(price) < 1 || Number(price) > 10_000_000) return 'Nhập giá nguyên, từ 1đ đến 10.000.000đ.'
    if (!book && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) return 'Nhập số cuốn nguyên, từ 0 trở lên.'
    return ''
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const wrong = check()
    setError(wrong)
    if (wrong) return
    setSending(true)
    const { hidden, ...rest } = draft
    const result = await callAdmin('admin_save_book', {
      p_book: { ...rest, id, price: Number(price), fictional: Boolean(draft.fictional), isActive: !hidden },
      p_is_new: !book,
      p_initial_stock: book ? 0 : Number(stock),
    })
    setSending(false)
    if (result.error !== null) setError(result.error)
    else await onSaved(book ? `Đã lưu ${draft.title.trim()}.` : `Đã thêm ${draft.title.trim()}.`)
  }

  const text = (name: 'title' | 'author', label: string) => (
    <label className="mt-4 block font-medium">
      {label}
      <input className="field mt-1" maxLength={200} value={draft[name]} onChange={(event) => set({ [name]: event.target.value })} />
    </label>
  )

  return (
    <form noValidate className="flex h-full flex-col" onSubmit={(event) => void submit(event)}>
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 id="book-form-title" className="text-2xl font-extrabold tracking-tight">
          {book ? `Sửa ${book.title}` : 'Thêm sách'}
        </h2>
        <button type="button" aria-label="Đóng" className="grid size-11 shrink-0 place-items-center" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>

      <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
        <div className="grid gap-x-8 sm:grid-cols-[1fr_11rem]">
          <div>
            {text('title', 'Tên sách')}
            {!book && id && <p className="mt-1 text-sm break-all text-muted">Địa chỉ trang: /store/{id}</p>}
            {text('author', 'Tác giả')}
          </div>
          <div className="cover-frame mt-6 w-36 sm:w-full">
            <BookCover book={{ ...draft, title: draft.title || 'Tên sách', author: draft.author || 'Tác giả' }} />
          </div>
        </div>
        <label className="mt-4 block font-medium">
          Mô tả
          <textarea rows={5} maxLength={2000} className="field mt-1" value={draft.description} onChange={(event) => set({ description: event.target.value })} />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="font-medium">
            Thể loại
            <select className="field mt-1" value={draft.category} onChange={(event) => set({ category: event.target.value })}>
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-medium">
            Tâm trạng
            <select className="field mt-1" value={draft.mood} onChange={(event) => set({ mood: event.target.value })}>
              {moods.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-medium">
            Giá (đồng)
            <input type="number" inputMode="numeric" min={1} className="field mt-1" value={price} onChange={(event) => setPrice(event.target.value)} />
          </label>
          {!book && (
            <label className="font-medium">
              Số cuốn nhập kho
              <input type="number" inputMode="numeric" min={0} className="field mt-1" value={stock} onChange={(event) => setStock(event.target.value)} />
            </label>
          )}
          <label className="font-medium">
            Màu bìa
            <select
              className="field mt-1"
              value={palette}
              onChange={(event) => {
                const [background, foreground] = palettes[Number(event.target.value)]
                set({ cover: { ...draft.cover, background, foreground } })
              }}
            >
              {palette === -1 && <option value={-1}>Màu hiện tại</option>}
              {palettes.map(([, , name], index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-medium">
            Kiểu bìa
            <select
              className="field mt-1"
              value={draft.cover.layout}
              onChange={(event) => set({ cover: { ...draft.cover, layout: event.target.value as Book['cover']['layout'] } })}
            >
              {layouts.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-5 flex min-h-11 items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-ink"
            checked={Boolean(draft.fictional)}
            onChange={(event) => set({ fictional: event.target.checked || undefined })}
          />
          Sách minh họa, không có thật
        </label>
      </div>

      <div className="border-t border-ink/15 p-5">
        <p role="alert" className="mb-3 font-medium text-error empty:hidden">
          {error}
        </p>
        <button type="submit" className="button w-full" disabled={sending}>
          <span className="bw-fold">{sending ? 'Đang lưu…' : 'Lưu sách'}</span>
        </button>
      </div>
    </form>
  )
}
