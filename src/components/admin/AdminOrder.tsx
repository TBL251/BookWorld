import { useState } from 'react'
import { formatDate } from '../../services/accounts'
import { callAdmin, timeSince } from '../../services/admin'
import { isWaitingForTransfer, stopNames } from '../../services/orderStatus'
import { formatPrice } from '../../services/pricing'
import type { Order, OrderStatus } from '../../types'
import { OrderTimeline } from '../order/OrderTimeline'
import { PriceSummary } from '../shop/PriceSummary'
import { Dialog } from '../ui/Dialog'

interface AdminOrderProps {
  order: Order
  open: boolean
  label: string
  payment: string
  onToggle: () => void
  onChanged: (order: Order, message: string) => void
}

const next: Partial<Record<OrderStatus, { to: OrderStatus; button: string; done: string }>> = {
  pending: { to: 'confirmed', button: 'Xác nhận đơn', done: 'Đã xác nhận' },
  confirmed: { to: 'shipping', button: 'Bắt đầu giao', done: 'Đã chuyển sang đang giao' },
  shipping: { to: 'delivered', button: 'Đã giao xong', done: 'Đã giao' },
}

export function AdminOrder({ order, open, label, payment, onToggle, onChanged }: AdminOrderProps) {
  const [now] = useState(Date.now)
  const [note, setNote] = useState('')
  const [stop, setStop] = useState('')
  const [asking, setAsking] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const step = next[order.status!]
  const { recipient } = order
  const count = order.lines.reduce((sum, line) => sum + line.quantity, 0)

  const run = async (name: 'admin_set_order_status' | 'admin_add_tracking', args: Record<string, unknown>, message: string) => {
    setSending(true)
    setError('')
    const result = await callAdmin<Order>(name, { p_order_id: order.id, p_note: note, ...args })
    setSending(false)
    if (result.error !== null) {
      setError(result.error)
      return
    }
    setNote('')
    setStop('')
    onChanged(result.data, `${message}: ${order.id}.`)
  }
  const move = (to: OrderStatus, message: string) => run('admin_set_order_status', { p_from: order.status, p_to: to }, message)

  return (
    <article aria-label={`Đơn ${order.id}`}>
      <button
        type="button"
        aria-expanded={open}
        className="grid w-full gap-x-6 gap-y-0.5 px-2 py-4 text-left hover:bg-white md:grid-cols-[9rem_1fr_1.2fr_1fr_8rem] md:items-baseline"
        onClick={onToggle}
      >
        <span className="font-bold underline underline-offset-4">{order.id}</span>
        <span className="font-bold">{label}</span>
        <span className="min-w-0 truncate">{recipient.name || 'Tài khoản đã xóa'}{recipient.province && `, ${recipient.province}`}</span>
        <span className="text-muted">
          {count} cuốn, {timeSince(order.createdAt, now)}
        </span>
        <span className="font-bold tabular-nums md:text-right">{formatPrice(order.total)}</span>
      </button>

      {open && (
        <div className="grid gap-x-16 gap-y-8 pt-2 pb-8 lg:grid-cols-2">
          <div className="min-w-0">
            <PriceSummary lines={order.lines} price={order} code={order.code} />
            <p className="mt-3">{payment} (mô phỏng)</p>
            <h3 className="mt-6 text-lg font-bold">Người nhận</h3>
            {recipient.name ? (
              <address className="break-words not-italic">
                {recipient.name}, {recipient.phone}
                <br />
                {[recipient.address, recipient.ward, recipient.province].filter(Boolean).join(', ')}
                {recipient.note && (
                  <>
                    <br />
                    Ghi chú: {recipient.note}
                  </>
                )}
              </address>
            ) : (
              <p className="text-muted">Thông tin người nhận đã được ẩn danh.</p>
            )}
            {order.expectedTo && <p className="mt-3 text-muted">Hẹn giao trước hết ngày {formatDate(order.expectedTo)}.</p>}
            {order.trackingCode && <p className="text-muted">Mã vận đơn {order.trackingCode} (mô phỏng).</p>}
          </div>

          <div className="min-w-0">
            {step && (
              <div className="mb-8 bg-white p-5">
                {isWaitingForTransfer(order) && <p className="mb-3 font-medium">Khách chưa chuyển khoản nên chưa xác nhận được.</p>}
                <label className="font-medium">
                  Ghi chú khách sẽ thấy (không bắt buộc)
                  <input className="field mt-1" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
                </label>
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <button type="button" className="button" disabled={sending || isWaitingForTransfer(order)} onClick={() => void move(step.to, step.done)}>
                    <span className="bw-fold">{step.button}</span>
                  </button>
                  <button type="button" className="text-link text-error" disabled={sending} onClick={() => setAsking(true)}>
                    Hủy đơn
                  </button>
                </div>
                {order.status === 'shipping' && (
                  <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-ink/15 pt-4">
                    <label className="min-w-48 flex-1 font-medium">
                      Thêm mốc giao hàng
                      <select className="field mt-1" value={stop} onChange={(event) => setStop(event.target.value)}>
                        <option value="">Chọn mốc</option>
                        {Object.entries(stopNames).map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="min-h-12 shrink-0 border-[1.5px] border-ink px-5 font-bold hover:bg-paper disabled:opacity-40"
                      disabled={sending || !stop}
                      onClick={() => void run('admin_add_tracking', { p_step: stop }, 'Đã thêm mốc giao hàng')}
                    >
                      Thêm mốc
                    </button>
                  </div>
                )}
                <p role="alert" className="mt-3 font-medium text-error empty:hidden">
                  {error}
                </p>
              </div>
            )}
            <h3 className="text-lg font-bold">Lịch sử</h3>
            <OrderTimeline events={order.events ?? []} forAdmin />
          </div>
        </div>
      )}

      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={`cancel-${order.id}`} className="modal">
        <div className="p-6">
          <h2 id={`cancel-${order.id}`} className="text-2xl font-extrabold tracking-tight">
            Hủy đơn {order.id}?
          </h2>
          <p className="mt-3">
            {count} cuốn trở lại kho, khách được trả điểm đã dùng{order.paymentStatus === 'paid' && ' và tiền ghi là đã hoàn (mô phỏng)'}. Đơn đã hủy không mở
            lại được.
          </p>
          {/* The same as the note above, because one of them goes along. */}
          <label className="mt-4 block font-medium">
            Lý do khách sẽ thấy (không bắt buộc)
            <input className="field mt-1" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className="button"
              onClick={() => {
                setAsking(false)
                void move('cancelled', 'Đã hủy')
              }}
            >
              <span className="bw-fold">Hủy đơn này</span>
            </button>
            <button type="button" className="text-link" onClick={() => setAsking(false)}>
              Giữ đơn
            </button>
          </div>
        </div>
      </Dialog>
    </article>
  )
}
