import { useState } from 'react'
import { useAdminData } from '../../hooks/useAdminData'
import { formatDate } from '../../services/accounts'
import { callAdmin, type AdminPromo } from '../../services/admin'
import { formatNumber, formatPrice, normalizeCode } from '../../services/pricing'
import { dayOf } from '../../services/tracker'
import { LoadState } from './LoadState'

const describe = (promo: AdminPromo) =>
  [
    promo.kind === 'percent' ? `Giảm ${promo.value}%` : `Giảm ${formatPrice(promo.value)}`,
    promo.maxDiscount !== null && `tối đa ${formatPrice(promo.maxDiscount)}`,
    promo.minOrder > 0 && `đơn từ ${formatPrice(promo.minOrder)}`,
    promo.firstOrderOnly && 'chỉ đơn đầu tiên',
    promo.expiresAt && `hết hạn ${formatDate(promo.expiresAt)}`,
  ]
    .filter(Boolean)
    .join(', ')

export function AdminPromos() {
  const { data: promos, error, reload } = useAdminData<AdminPromo[]>('admin_promos')
  const [editing, setEditing] = useState<AdminPromo | null>(null)
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState('')

  const save = async (promo: Omit<AdminPromo, 'usedCount'>, message: string) => {
    setStatus('')
    setFailed('')
    const result = await callAdmin('admin_save_promo', { p_promo: promo })
    if (result.error !== null) {
      setFailed(result.error)
      return false
    }
    await reload()
    setStatus(message)
    return true
  }

  if (!promos) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải mã…</p>

  return (
    <div className="mt-8 grid gap-x-16 gap-y-14 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <LoadState error={error} onRetry={reload} />
        <p role="status" className="min-h-6 font-medium">
          {status}
        </p>
        <ul className="mt-2 border-t-2 border-ink">
          {promos.map((promo) => (
            <li key={promo.code} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-ink/15 py-4">
              <div className="min-w-56 flex-1">
                <h3 className="text-xl font-extrabold">
                  <span className={promo.active ? 'highlight-mark px-1' : 'px-1 text-muted'}>{promo.code}</span>
                </h3>
                <p>{describe(promo)}</p>
                <p className="text-sm text-muted">
                  Đã dùng {formatNumber(promo.usedCount)}
                  {promo.usageLimit !== null && ` trên ${formatNumber(promo.usageLimit)}`} lượt{!promo.active && ', đang tắt'}
                </p>
              </div>
              <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Sửa mã ${promo.code}`} onClick={() => setEditing(promo)}>
                Sửa
              </button>
              <button
                type="button"
                className="min-h-11 min-w-11 font-medium underline underline-offset-4"
                aria-label={`${promo.active ? 'Tắt' : 'Bật'} mã ${promo.code}`}
                onClick={() => void save({ ...promo, active: !promo.active }, `Đã ${promo.active ? 'tắt' : 'bật'} mã ${promo.code}.`)}
              >
                {promo.active ? 'Tắt' : 'Bật'}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <PromoForm
        key={editing?.code ?? 'new'}
        promo={editing}
        taken={promos.map(({ code }) => code)}
        failed={failed}
        onCancel={() => setEditing(null)}
        onSave={async (promo) => {
          const saved = await save(promo, `Đã lưu mã ${promo.code}.`)
          if (saved) setEditing(null)
          return saved
        }}
      />
    </div>
  )
}

interface PromoFormProps {
  promo: AdminPromo | null
  taken: string[]
  failed: string
  onCancel: () => void
  onSave: (promo: Omit<AdminPromo, 'usedCount'>) => Promise<boolean>
}

function PromoForm({ promo, taken, failed, onCancel, onSave }: PromoFormProps) {
  const [kind, setKind] = useState(promo?.kind ?? 'percent')
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const number = (name: string) => {
      const text = String(data.get(name) ?? '').trim()
      return text === '' ? null : Number(text)
    }
    const code = promo?.code ?? normalizeCode(String(data.get('code')))
    const value = number('value')
    const [maxDiscount, minOrder, usageLimit] = [number('maxDiscount'), number('minOrder') ?? 0, number('usageLimit')]
    const day = String(data.get('expiresAt'))

    const wrong = !/^[A-Z0-9]{3,20}$/.test(code)
      ? 'Mã gồm 3 đến 20 chữ cái không dấu hoặc số, không có khoảng trắng.'
      : !promo && taken.includes(code)
        ? `Đã có mã ${code}. Bấm Sửa ở mã đó để thay đổi.`
        : value === null || !Number.isInteger(value) || value < 1 || (kind === 'percent' && value > 100)
          ? kind === 'percent' ? 'Nhập phần trăm giảm từ 1 đến 100.' : 'Nhập số tiền giảm.'
          : [maxDiscount, usageLimit].some((item) => item !== null && (!Number.isInteger(item) || item < 1)) || !Number.isInteger(minOrder) || minOrder < 0
            ? 'Các ô số phải là số nguyên dương, hoặc để trống.'
            : ''
    setError(wrong)
    if (wrong) return
    const saved = await onSave({
      code,
      kind,
      value: value!,
      maxDiscount: kind === 'percent' ? maxDiscount : null,
      minOrder,
      usageLimit,
      firstOrderOnly: data.has('firstOrderOnly'),
      active: promo?.active ?? true,
      // The whole last day counts, in Vietnam.
      expiresAt: day ? `${day}T23:59:59+07:00` : null,
    })
    if (saved) form.reset()
  }

  const numeric = (name: 'value' | 'maxDiscount' | 'minOrder' | 'usageLimit', label: string) => (
    <label className="mt-4 block font-medium">
      {label}
      <input name={name} type="number" inputMode="numeric" min={0} className="field mt-1" defaultValue={promo?.[name] ?? ''} />
    </label>
  )

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      <h2 className="text-2xl font-extrabold tracking-tight">{promo ? `Sửa mã ${promo.code}` : 'Thêm mã'}</h2>
      {!promo && (
        <label className="mt-4 block font-medium">
          Mã
          <input name="code" className="field mt-1 uppercase" maxLength={20} autoComplete="off" />
        </label>
      )}
      <label className="mt-4 block font-medium">
        Kiểu giảm
        <select className="field mt-1" value={kind} onChange={(event) => setKind(event.target.value as AdminPromo['kind'])}>
          <option value="percent">Theo phần trăm</option>
          <option value="fixed">Số tiền cố định</option>
        </select>
      </label>
      {numeric('value', kind === 'percent' ? 'Phần trăm giảm' : 'Số tiền giảm (đồng)')}
      {kind === 'percent' && numeric('maxDiscount', 'Giảm tối đa (đồng, để trống nếu không giới hạn)')}
      {numeric('minOrder', 'Tiền hàng tối thiểu (đồng)')}
      {numeric('usageLimit', 'Tổng số lượt dùng (để trống nếu không giới hạn)')}
      <label className="mt-4 block font-medium">
        Ngày cuối dùng được (để trống nếu không hết hạn)
        <input name="expiresAt" type="date" className="field mt-1" defaultValue={promo?.expiresAt ? dayOf(new Date(promo.expiresAt)) : ''} />
      </label>
      <label className="mt-4 flex min-h-11 items-center gap-3 font-medium">
        <input name="firstOrderOnly" type="checkbox" className="size-5 shrink-0 accent-ink" defaultChecked={promo?.firstOrderOnly} />
        Chỉ cho đơn đầu tiên
      </label>
      <p role="alert" className="mt-2 font-medium text-error empty:hidden">
        {error || failed}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-6">
        <button type="submit" className="button">
          <span className="bw-fold">Lưu mã</span>
        </button>
        {promo && (
          <button type="button" className="text-link" onClick={onCancel}>
            Thôi sửa
          </button>
        )}
      </div>
    </form>
  )
}
