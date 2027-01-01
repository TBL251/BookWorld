import { useState } from 'react'
import { Link } from 'react-router-dom'
import { findBook } from '../../data/books'
import { formatDate } from '../../services/accounts'
import { statusNames } from '../../services/orderStatus'
import { formatPrice } from '../../services/pricing'
import type { Order, OrderStatus } from '../../types'
import { BookCover } from '../book/BookCover'

/** Every order with a book in it, so that it can be recognised. */
export function OrderList({ orders }: { orders: Order[] }) {
  const [wanted, setWanted] = useState<OrderStatus | ''>('')
  // Orders kept in the browser have no state.
  const canFilter = orders.filter(({ status }) => status).length >= 5
  const shown = canFilter && wanted ? orders.filter(({ status }) => status === wanted) : orders

  return (
    <>
      {canFilter && (
        <label className="mt-3 block font-medium">
          Trạng thái
          <select className="field mt-1" value={wanted} onChange={(event) => setWanted(event.target.value as OrderStatus | '')}>
            <option value="">Tất cả</option>
            {Object.entries(statusNames).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {shown.length === 0 && <p className="mt-3">Không có đơn nào ở trạng thái này.</p>}
      <ul className="mt-3 divide-y divide-ink/15">
        {shown.map(({ id, createdAt, lines, status, total }) => {
          const book = lines[0] && findBook(lines[0].bookId)
          return (
            <li key={id} className="grid grid-cols-[3.5rem_1fr] gap-4 py-4">
              <div className="cover-frame">{book && <BookCover book={book} />}</div>
              <div>
                <Link to={`/order/${id}`} className="group block min-h-11">
                  <span className="font-bold group-hover:underline">
                    {lines[0]?.title}
                    {lines.length > 1 && ` và ${lines.length - 1} cuốn khác`}
                  </span>
                  <span className="block text-sm text-muted">
                    {id}, {formatDate(createdAt)}
                  </span>
                </Link>
                <p className="flex flex-wrap justify-between gap-x-6 font-medium">
                  {status && statusNames[status]} <span className="ml-auto tabular-nums">{formatPrice(total)}</span>
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
