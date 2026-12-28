import { Check } from 'lucide-react'
import { formatDate } from '../../services/accounts'
import { statusNames, steps } from '../../services/orderStatus'
import type { Order, OrderStatus } from '../../types'
import { OrderTimeline } from './OrderTimeline'

/** Where an online order is: four steps, the parcel, and everything that happened. */
export function OrderProgress({ order, status }: { order: Order; status: OrderStatus }) {
  const reached = steps.findIndex((step) => step === status)

  return (
    <section aria-label="Theo dõi đơn" className="mt-10">
      {status !== 'cancelled' && (
        <ol className="grid gap-y-1 sm:grid-cols-4 sm:gap-x-3">
          {steps.map((step, index) => (
            <li
              key={step}
              aria-current={index === reached ? 'step' : undefined}
              className={`flex items-center gap-2 border-t-4 py-2 font-bold ${index <= reached ? 'border-ink' : 'border-ink/20 font-medium text-muted'}`}
            >
              {index < reached && <Check aria-hidden="true" className="size-4 shrink-0" />}
              <span className={index === reached ? 'highlight-mark px-1' : ''}>{statusNames[step]}</span>
              {index < reached && <span className="sr-only">, đã xong</span>}
            </li>
          ))}
        </ol>
      )}

      {order.expectedFrom && order.expectedTo && status !== 'delivered' && status !== 'cancelled' && (
        <p className="mt-4 text-lg">
          Dự kiến nhận từ <strong>{formatDate(order.expectedFrom)}</strong> đến <strong>{formatDate(order.expectedTo)}</strong>.
        </p>
      )}
      {order.trackingCode && (
        <p className="mt-2">
          Mã vận đơn <strong className="tabular-nums">{order.trackingCode}</strong>{' '}
          <span className="text-muted">(mã mô phỏng, không tra được ở hãng giao hàng)</span>
        </p>
      )}

      <h2 className="mt-8 text-2xl font-extrabold tracking-tight">Lịch sử đơn</h2>
      <OrderTimeline events={order.events ?? []} />
    </section>
  )
}
