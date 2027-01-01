import { Link } from 'react-router-dom'
import { formatDate } from '../../services/accounts'
import { pointChanges } from '../../services/orders'
import { formatNumber } from '../../services/pricing'
import type { Order } from '../../types'

export function PointChanges({ orders }: { orders: Order[] }) {
  const changes = pointChanges(orders)
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 font-bold underline underline-offset-4">Điểm đã cộng và trừ</summary>
      <p className="text-sm text-muted">{changes.length > 0 ? 'Tính từ các đơn của bạn.' : 'Chưa có đơn nào cộng hay trừ điểm.'}</p>
      <ul data-lenis-prevent className="mt-1 max-h-64 divide-y divide-ink/15 overflow-y-auto overscroll-contain">
        {changes.map(({ id, createdAt, earned, used }) => (
          <li key={id} className="flex items-center justify-between gap-6 py-2">
            <Link to={`/order/${id}`} className="min-h-11">
              <span className="font-medium underline underline-offset-4">{id}</span>
              <span className="block text-sm text-muted">{formatDate(createdAt)}</span>
            </Link>
            <span className="shrink-0 font-medium tabular-nums">
              {earned > 0 && `+${formatNumber(earned)}`}
              {earned > 0 && used > 0 && ', '}
              {used > 0 && `−${formatNumber(used)}`}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
