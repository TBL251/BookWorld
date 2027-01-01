import { useState } from 'react'
import { useAdminData } from '../../hooks/useAdminData'
import { tiers, type TierId } from '../../data/membership'
import { callAdmin, type AdminPromo } from '../../services/admin'
import { formatNumber, normalizeCode } from '../../services/pricing'
import { dayOf } from '../../services/tracker'
import { voucherAmount, voucherTerms } from '../../services/vouchers'
import { LoadState } from './LoadState'

const describe = (promo: AdminPromo) => [`Giảm ${voucherAmount(promo)}`, ...voucherTerms(promo)].join(', ')

const situation = ({ active, isPublic, startsAt }: AdminPromo, now: number) =>
  [
    !active && 'đang tắt',
    startsAt !== null && Date.parse(startsAt) > now && 'chưa bắt đầu',
    isPublic ? 'công khai' : 'chỉ người biết mã',
  ]
    .filter(Boolean)
    .join(', ')

export function AdminPromos() {
  const { data: promos, error, reload } = useAdminData<AdminPromo[]>('admin_promos')
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState('')
  const [now] = useState(() => Date.now())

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

  // From the list, which may have switched it off since.
  const editing = promos.find(({ code }) => code === editingCode) ?? null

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
                <h2 className="text-xl font-extrabold">
                  <span className={promo.active ? 'highlight-mark px-1' : 'px-1 text-muted'}>{promo.code}</span>
                </h2>
                {promo.title && <p className="font-medium">{promo.title}</p>}
                <p>{describe(promo)}</p>
                <p className="text-sm text-muted">
                  Đã dùng {formatNumber(promo.usedCount)}
                  {promo.usageLimit !== null && ` trên ${formatNumber(promo.usageLimit)}`} lượt, {situation(promo, now)}
                </p>
              </div>
              <button type="button" className="min-h-11 min-w-11 font-medium underline underline-offset-4" aria-label={`Sửa mã ${promo.code}`} onClick={() => setEditingCode(promo.code)}>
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
        onCancel={() => setEditingCode(null)}
        onSave={async (promo) => {
          const saved = await save(promo, `Đã lưu mã ${promo.code}.`)
          if (saved) setEditingCode(null)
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
    const [perUserLimit, perUserDays] = [number('perUserLimit'), number('perUserDays')]
    const [firstDay, day] = [String(data.get('startsAt')), String(data.get('expiresAt'))]

    const wrong = !/^[A-Z0-9]{3,20}$/.test(code)
      ? 'Mã gồm 3 đến 20 chữ cái không dấu hoặc số, không có khoảng trắng.'
      : !promo && taken.includes(code)
        ? `Đã có mã ${code}. Bấm Sửa ở mã đó để thay đổi.`
        : value === null || !Number.isInteger(value) || value < 1 || (kind === 'percent' && value > 100)
          ? kind === 'percent' ? 'Nhập phần trăm giảm từ 1 đến 100.' : 'Nhập số tiền giảm.'
          : [maxDiscount, usageLimit, perUserLimit, perUserDays].some((item) => item !== null && (!Number.isInteger(item) || item < 1)) || !Number.isInteger(minOrder) || minOrder < 0
            ? 'Các ô số phải là số nguyên dương, hoặc để trống.'
            : perUserDays !== null && perUserLimit === null
              ? 'Ghi số lượt mỗi người, vì đã ghi số ngày dùng lại.'
            : firstDay && day && firstDay > day
              ? 'Ngày cuối phải từ ngày bắt đầu trở đi.'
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
      title: String(data.get('title')).trim(),
      isPublic: data.has('isPublic'),
      minTier: String(data.get('minTier')) as TierId,
      perUserLimit,
      perUserDays,
      startsAt: firstDay ? `${firstDay}T00:00:00+07:00` : null,
      // The whole last day counts, in Vietnam.
      expiresAt: day ? `${day}T23:59:59+07:00` : null,
    })
    if (saved) form.reset()
  }

  const numeric = (name: 'value' | 'maxDiscount' | 'minOrder' | 'usageLimit' | 'perUserLimit' | 'perUserDays', label: string) => (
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
        Tên khách sẽ thấy (không bắt buộc)
        <input name="title" className="field mt-1" maxLength={80} autoComplete="off" defaultValue={promo?.title} />
      </label>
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
      {numeric('perUserLimit', 'Số lượt mỗi người (để trống nếu không giới hạn)')}
      {numeric('perUserDays', 'Dùng lại được sau bao nhiêu ngày (để trống nếu không dùng lại)')}
      <label className="mt-4 block font-medium">
        Dành cho
        <select name="minTier" className="field mt-1" defaultValue={promo?.minTier ?? 'free'}>
          {tiers.map(({ id, name }, index) => (
            <option key={id} value={id}>
              {index === 0 ? 'Mọi tài khoản' : `Gói ${name}${index === tiers.length - 1 ? '' : ' trở lên'}`}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 block font-medium">
        Ngày bắt đầu (để trống nếu dùng được ngay)
        <input name="startsAt" type="date" className="field mt-1" defaultValue={promo?.startsAt ? dayOf(new Date(promo.startsAt)) : ''} />
      </label>
      <label className="mt-4 block font-medium">
        Ngày cuối dùng được (để trống nếu không hết hạn)
        <input name="expiresAt" type="date" className="field mt-1" defaultValue={promo?.expiresAt ? dayOf(new Date(promo.expiresAt)) : ''} />
      </label>
      <label className="mt-4 flex min-h-11 items-center gap-3 font-medium">
        <input name="firstOrderOnly" type="checkbox" className="size-5 shrink-0 accent-ink" defaultChecked={promo?.firstOrderOnly} />
        Chỉ cho đơn đầu tiên
      </label>
      <label className="mt-1 flex min-h-11 items-center gap-3 font-medium">
        <input name="isPublic" type="checkbox" className="size-5 shrink-0 accent-ink" defaultChecked={promo?.isPublic} />
        Hiện ở trang Voucher cho mọi người thấy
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
