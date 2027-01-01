import { useState } from 'react'
import { useShop } from '../../context/shop'
import { useAdminData } from '../../hooks/useAdminData'
import { callAdmin } from '../../services/admin'
import { isWaitingForTransfer, paymentNames, statusNames } from '../../services/orderStatus'
import type { Order } from '../../types'
import { AdminOrder } from './AdminOrder'
import { LoadState } from './LoadState'

const PAGE = 50
/** Constant, so `args` keep their identity between drawings. */
const filters = [
  { id: 'tat-ca', name: 'Tất cả', args: {} },
  { id: 'pending', name: statusNames.pending, args: { p_status: 'pending' } },
  { id: 'qr', name: 'QR chưa trả', args: { p_unpaid_qr: true } },
  { id: 'confirmed', name: statusNames.confirmed, args: { p_status: 'confirmed' } },
  { id: 'shipping', name: statusNames.shipping, args: { p_status: 'shipping' } },
  { id: 'delivered', name: statusNames.delivered, args: { p_status: 'delivered' } },
  { id: 'cancelled', name: statusNames.cancelled, args: { p_status: 'cancelled' } },
]

export function AdminOrders() {
  const [filter, setFilter] = useState(filters[0])

  return (
    <>
      <div role="group" aria-label="Lọc đơn" className="mt-6 flex flex-wrap gap-x-6 gap-y-1 font-bold">
        {filters.map((item) => (
          <button key={item.id} type="button" aria-pressed={item === filter} className="min-h-11 hover:underline" onClick={() => setFilter(item)}>
            <span className={`px-1 ${item === filter ? 'highlight-mark' : ''}`}>{item.name}</span>
          </button>
        ))}
      </div>
      <OrderList key={filter.id} args={filter.args} />
    </>
  )
}

function OrderList({ args }: { args: Record<string, unknown> }) {
  const { refresh } = useShop()
  const { data: orders, setData, error, reload } = useAdminData<Order[]>('admin_orders', args)
  const [openId, setOpenId] = useState<string | null>(null)
  /** The last order of all, once it has been reached. Loading again begins at the first page, which ends at another. */
  const [end, setEnd] = useState<string | null>(null)
  const [status, setStatus] = useState('')

  const loadMore = async () => {
    const last = orders!.at(-1)!
    const result = await callAdmin<Order[]>('admin_orders', { ...args, p_before_at: last.createdAt, p_before_id: last.id })
    if (result.error !== null) {
      setStatus(result.error)
      return
    }
    const all = [...orders!, ...result.data]
    if (result.data.length < PAGE) setEnd(all.at(-1)!.id)
    setData(all)
  }

  if (!orders) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải đơn…</p>

  return (
    <>
      <LoadState error={error} onRetry={reload} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8">
        <p role="status" className="min-h-6 font-medium">
          {status}
        </p>
        <button type="button" className="text-link" onClick={() => void reload()}>
          Tải lại
        </button>
      </div>
      {orders.length === 0 ? (
        <p className="mt-4 text-lg">Không có đơn nào ở mục này.</p>
      ) : (
        <ul className="border-t-2 border-ink">
          {orders.map((order) => (
            <li key={order.id} className="border-b-2 border-ink">
              <AdminOrder
                order={order}
                open={openId === order.id}
                label={`${statusNames[order.status!]}${isWaitingForTransfer(order) ? ', chờ chuyển khoản' : ''}`}
                payment={`${order.paymentMethod === 'qr' ? 'QR' : 'COD'}, ${paymentNames[order.paymentStatus!].toLowerCase()}`}
                onToggle={() => setOpenId(openId === order.id ? null : order.id)}
                onChanged={(changed, message) => {
                  setData(orders.map((item) => (item.id === changed.id ? changed : item)))
                  setStatus(message)
                  // Stock on the rest of the site may have moved.
                  void refresh()
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {orders.length >= PAGE && orders.at(-1)!.id !== end && (
        <button type="button" className="text-link mt-4" onClick={() => void loadMore()}>
          Xem đơn cũ hơn
        </button>
      )}
    </>
  )
}
