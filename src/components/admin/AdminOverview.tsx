import { Link } from 'react-router-dom'
import { useAdminData } from '../../hooks/useAdminData'
import type { Dashboard } from '../../services/admin'
import { formatNumber, formatPrice } from '../../services/pricing'
import { dayOf } from '../../services/tracker'
import { DayChart } from '../ui/DayChart'
import { LoadState } from './LoadState'

/** Short amounts for the axis: 500k, 1,5tr. */
const short = (value: number) => (value >= 1_000_000 ? `${formatNumber(value / 1_000_000)}tr` : value >= 1000 ? `${formatNumber(value / 1000)}k` : String(value))

export function AdminOverview() {
  const { data, error, reload } = useAdminData<Dashboard>('admin_dashboard')
  if (!data) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải số liệu…</p>

  const figures = [
    { name: 'Đã thu (mô phỏng)', value: formatPrice(data.collected), note: `Gồm ${formatPrice(data.shipping)} phí giao` },
    { name: 'Chờ thu', value: formatPrice(data.awaiting), note: 'Đơn chưa trả, chưa hủy' },
    { name: 'Đơn chờ xác nhận', value: formatNumber(data.counts.pending ?? 0), note: `${formatNumber(data.counts.shipping ?? 0)} đơn đang giao`, to: '/admin?tab=don-hang&status=pending' },
    { name: 'Đơn đã giao', value: formatNumber(data.counts.delivered ?? 0), note: `${formatNumber(data.counts.cancelled ?? 0)} đơn đã hủy` },
  ]

  return (
    <>
      <LoadState error={error} onRetry={reload} />
      <dl className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:gap-x-10 lg:grid-cols-4">
        {figures.map(({ name, value, note, to }) => (
          <div key={name} className="relative border-t-2 border-ink pt-3">
            <dt className="font-medium">
              {/* The whole card can be pressed. */}
              {to ? (
                <Link to={to} className="underline underline-offset-4 after:absolute after:inset-0">
                  {name}
                </Link>
              ) : (
                name
              )}
            </dt>
            <dd>
              <span className="text-2xl font-extrabold tracking-tight sm:text-3xl">{value}</span>
              <br />
              <span className="text-sm text-muted">{note}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-14 grid gap-x-16 gap-y-14 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0">
          <h2 className="mb-16 text-2xl font-extrabold tracking-tight">Tiền đã thu trong 7 ngày</h2>
          <DayChart
            days={data.days.map(({ day, total }) => ({ date: day, value: total }))}
            today={dayOf(new Date())}
            columns={[{ name: 'Đã thu', texts: data.days.map(({ total }) => formatPrice(total)) }]}
            formatAxis={short}
          />
        </div>
        <div className="space-y-12">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Bán chạy, tính đơn đã giao</h2>
            {data.top.length === 0 ? (
              <p className="mt-3 text-muted">Chưa có đơn nào được giao.</p>
            ) : (
              <ol className="mt-3 divide-y divide-ink/15">
                {data.top.map(({ bookId, title, quantity }) => (
                  <li key={bookId} className="flex justify-between gap-6 py-2">
                    <span className="font-medium">{title}</span>
                    <span className="tabular-nums">{formatNumber(quantity)} cuốn</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Sắp hết hàng</h2>
            {data.lowStock.length === 0 ? (
              <p className="mt-3 text-muted">Mọi sách còn trên 3 cuốn.</p>
            ) : (
              <>
                <ul className="mt-3 divide-y divide-ink/15">
                  {data.lowStock.map(({ bookId, title, left }) => (
                    <li key={bookId} className="flex items-center justify-between gap-6">
                      <Link to={`/admin?tab=sach&q=${encodeURIComponent(title)}`} className="text-link font-medium">
                        {title}
                      </Link>
                      <span className={left === 0 ? 'font-bold text-error' : ''}>{left === 0 ? 'Hết hàng' : `Còn ${left}`}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/admin?tab=sach" className="text-link mt-1">
                  Nhập thêm sách
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
