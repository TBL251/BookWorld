import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { useAdminData } from '../../hooks/useAdminData'
import { useCentred } from '../../hooks/useCentred'
import { callAdmin, type Dashboard } from '../../services/admin'
import { timeOf } from '../../services/flashSale'
import { isWaitingForTransfer, paymentNames, statusNames } from '../../services/orderStatus'
import type { Order } from '../../types'
import { AdminOrder } from './AdminOrder'
import { LoadState } from './LoadState'
import { PackingSlips } from './PackingSlips'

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

/** Those with something left to do. One that waits for its transfer cannot be confirmed yet. */
const canChoose = (order: Order) => ['pending', 'confirmed', 'shipping'].includes(order.status!) && !isWaitingForTransfer(order)

export function AdminOrders() {
  const [params, setParams] = useSearchParams()
  const filter = filters.find(({ id }) => id === params.get('status')) ?? filters[0]
  const line = useRef<HTMLDivElement>(null)
  useCentred(line, filter.id)
  const { data, reload: countAgain } = useAdminData<Dashboard>('admin_dashboard')
  /** Nobody counts the unpaid transfers by themselves. */
  const countOf = (id: string) =>
    !data || id === 'qr' ? null : id === 'tat-ca' ? Object.values(data.counts).reduce<number>((sum, count) => sum + (count ?? 0), 0) : (data.counts[id] ?? 0)

  return (
    <>
      <div
        ref={line}
        role="group"
        aria-label="Lọc đơn"
        className="relative mt-6 flex gap-x-6 gap-y-1 font-bold max-md:overflow-x-auto max-md:overscroll-x-contain max-md:whitespace-nowrap md:flex-wrap"
      >
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item === filter}
            className="min-h-11 shrink-0 hover:underline"
            onClick={() => setParams({ tab: 'don-hang', ...(item !== filters[0] && { status: item.id }) }, { replace: true, preventScrollReset: true })}
          >
            <span className={`px-1 ${item === filter ? 'highlight-mark' : ''}`}>{item.name}</span>
            {countOf(item.id) !== null && <span className="font-normal text-muted tabular-nums"> {countOf(item.id)}</span>}
          </button>
        ))}
      </div>
      <OrderList key={filter.id} args={filter.args} onCount={countAgain} />
    </>
  )
}

function OrderList({ args, onCount }: { args: Record<string, unknown>; onCount: () => Promise<void> }) {
  const { refresh } = useShop()
  const { data: orders, setData, error, at, reload } = useAdminData<Order[]>('admin_orders', args)
  const [openId, setOpenId] = useState<string | null>(null)
  /** The last order of all, once it has been reached. Loading again begins at the first page, which ends at another. */
  const [end, setEnd] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [chosenIds, setChosenIds] = useState<string[]>([])
  const [busy, setBusy] = useState<'loading' | 'confirming' | null>(null)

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

  const loadAgain = async () => {
    setBusy('loading')
    await Promise.all([reload(), onCount()])
    setBusy(null)
  }
  const replace = (changed: Order) => setData((current) => current && current.map((item) => (item.id === changed.id ? changed : item)))
  /** After a change. Stock on the rest of the site may have moved. */
  const spread = () => {
    void refresh()
    void onCount()
  }

  if (!orders) return error ? <LoadState error={error} onRetry={reload} /> : <p className="mt-6">Đang tải đơn…</p>

  const choices = orders.filter(canChoose)
  const chosen = choices.filter(({ id }) => chosenIds.includes(id))
  const toConfirm = chosen.filter((order) => order.status === 'pending')
  const confirmAll = async () => {
    setBusy('confirming')
    const failed: string[] = []
    // One after the other, so that it is certain which are done when the connection breaks.
    for (const [index, { id }] of toConfirm.entries()) {
      setStatus(`Đang xác nhận đơn ${index + 1} trên ${toConfirm.length}…`)
      const result = await callAdmin<Order>('admin_set_order_status', { p_order_id: id, p_from: 'pending', p_to: 'confirmed', p_note: '' })
      if (result.error === null) replace(result.data)
      else failed.push(`${id} (${result.error})`)
    }
    setStatus(`Đã xác nhận ${toConfirm.length - failed.length} đơn.${failed.length > 0 ? ` Chưa được: ${failed.join(', ')}.` : ''}`)
    setBusy(null)
    spread()
  }

  return (
    <>
      <LoadState error={error} onRetry={reload} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8">
        <p role="status" className="min-h-6 font-medium">
          {status}
        </p>
        <p className="flex flex-wrap items-center gap-x-4">
          {at && <span className="text-sm text-muted">Cập nhật lúc {timeOf(at)}</span>}
          <button type="button" className="text-link disabled:text-muted" disabled={busy !== null} onClick={() => void loadAgain()}>
            {busy === 'loading' ? 'Đang tải…' : 'Tải lại'}
          </button>
        </p>
      </div>
      {choices.length > 0 && (
        // The buttons stay when nothing is chosen, so that the list does not move under the pointer.
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pb-4">
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-ink"
              checked={chosen.length === choices.length}
              onChange={(event) => setChosenIds(event.target.checked ? choices.map(({ id }) => id) : [])}
            />
            Chọn cả {choices.length} đơn
          </label>
          <button type="button" className="button" disabled={busy !== null || toConfirm.length === 0} onClick={() => void confirmAll()}>
            <span className="bw-fold">Xác nhận {toConfirm.length} đơn</span>
          </button>
          <button
            type="button"
            className="min-h-12 border-[1.5px] border-ink px-5 font-bold hover:bg-white disabled:opacity-40"
            disabled={chosen.length === 0}
            onClick={() => window.print()}
          >
            In {chosen.length} phiếu giao
          </button>
        </div>
      )}
      <PackingSlips orders={chosen} />
      {orders.length === 0 ? (
        <p className="mt-4 text-lg">Không có đơn nào ở mục này.</p>
      ) : (
        <ul className="border-t-2 border-ink">
          {orders.map((order) => (
            <li key={order.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)] border-b-2 border-ink">
              {canChoose(order) ? (
                <label className="grid h-14 w-11 place-items-center">
                  <input
                    type="checkbox"
                    className="size-5 accent-ink"
                    aria-label={`Chọn đơn ${order.id}`}
                    checked={chosenIds.includes(order.id)}
                    onChange={(event) => setChosenIds((current) => (event.target.checked ? [...current, order.id] : current.filter((id) => id !== order.id)))}
                  />
                </label>
              ) : (
                <span />
              )}
              <AdminOrder
                order={order}
                open={openId === order.id}
                label={`${statusNames[order.status!]}${isWaitingForTransfer(order) ? ', chờ chuyển khoản' : ''}`}
                payment={`${order.paymentMethod === 'qr' ? 'QR' : 'COD'}, ${paymentNames[order.paymentStatus!].toLowerCase()}`}
                onToggle={() => setOpenId(openId === order.id ? null : order.id)}
                onChanged={(changed, message) => {
                  replace(changed)
                  setStatus(message)
                  spread()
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
