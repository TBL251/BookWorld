import { describeEvent } from '../../services/orderStatus'
import type { OrderEvent } from '../../types'

const timeFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

/** Newest first. */
export function OrderTimeline({ events, forAdmin }: { events: OrderEvent[]; forAdmin?: boolean }) {
  return (
    <ol reversed className="mt-3 divide-y divide-ink/15">
      {events
        .map((event, index) => ({ event, title: describeEvent(event, events[index - 1], forAdmin) }))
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
  )
}
