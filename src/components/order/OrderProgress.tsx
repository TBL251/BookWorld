import { Check } from 'lucide-react'
import { formatDate } from '../../services/accounts'
import { describeEvent, statusNames, steps } from '../../services/orderStatus'
import type { Order, OrderStatus } from '../../types'

const timeFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

/** Where an online order is: four steps, the parcel, and everything that happened. */
export function OrderProgress({ order, status }: { order: Order; status: OrderStatus }) {
  const events = order.events ?? []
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
      <ol reversed className="mt-3 divide-y divide-ink/15">
        {events
          .map((event, index) => ({ event, title: describeEvent(event, events[index - 1]) }))
          .reverse()
          .map(({ event, title }) => (
            <li key={`${event.at}-${title}`} className="flex flex-wrap items-baseline justify-between gap-x-6 py-2">
              <span className="min-w-0 break-words">
                <span className="font-medium">{title}</span>
                {event.note && <span className="text-muted">: {event.note}</span>}
              </span>
              <time dateTime={event.at} className="text-sm text-muted tabular-nums">
                {timeFormatter.format(new Date(event.at))}
              </time>
            </li>
          ))}
      </ol>
    </section>
  )
}
