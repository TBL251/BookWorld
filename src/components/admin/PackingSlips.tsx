import { createPortal } from 'react-dom'
import { formatDate } from '../../services/accounts'
import { booksToPick, cashToCollect } from '../../services/admin'
import { formatPrice } from '../../services/pricing'
import type { Order } from '../../types'
import './PackingSlips.css'

/** A page for each order, to go with the parcel. Several begin with the list of books to fetch. Printed by `window.print()`. */
export function PackingSlips({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return null
  const books = booksToPick(orders)

  return createPortal(
    <div className="slips">
      {orders.length > 1 && (
        <section aria-label="Sách cần lấy">
          <h1 className="text-2xl font-extrabold">Sách cần lấy cho {orders.length} đơn</h1>
          <Lines lines={books} />
          <p className="mt-3 font-bold">Tổng {books.reduce((sum, { quantity }) => sum + quantity, 0)} cuốn</p>
        </section>
      )}
      {orders.map((order) => {
        const { id, createdAt, recipient, lines, trackingCode } = order
        return (
          <section key={id} aria-label={`Phiếu giao ${id}`}>
            <p>BookWorld, phiếu giao hàng (mô phỏng)</p>
            <h1 className="text-3xl font-extrabold">{id}</h1>
            <p>
              Đặt ngày {formatDate(createdAt)}
              {trackingCode && `, mã vận đơn ${trackingCode}`}
            </p>
            <p className="mt-5 text-xl font-bold">
              {recipient.name}, {recipient.phone}
            </p>
            <p className="text-xl">{[recipient.address, recipient.ward, recipient.province].filter(Boolean).join(', ')}</p>
            {recipient.note && <p>Ghi chú: {recipient.note}</p>}
            <Lines lines={lines} />
            <p className="mt-5 text-2xl">
              Tiền thu hộ <strong>{formatPrice(cashToCollect(order))}</strong>
            </p>
          </section>
        )
      })}
    </div>,
    document.body,
  )
}

function Lines({ lines }: { lines: { title: string; quantity: number }[] }) {
  return (
    <table className="mt-5 w-full text-left">
      <thead>
        <tr>
          <th scope="col">Sách</th>
          <th scope="col" className="text-right">
            Số cuốn
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map(({ title, quantity }) => (
          <tr key={title}>
            <td>{title}</td>
            <td className="text-right">{quantity}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
