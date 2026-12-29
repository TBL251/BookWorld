import { formatNumber, formatPrice } from '../../services/pricing'
import type { OrderLine, Price } from '../../types'

interface PriceSummaryProps {
  lines: OrderLine[]
  price: Price
  code: string
  /** The place of delivery is not known yet, so neither is its fee. */
  feeUnknown?: boolean
}

export function PriceSummary({ lines, price, code, feeUnknown }: PriceSummaryProps) {
  return (
    <>
      <ul className="divide-y divide-ink/15">
        {lines.map((line) => (
          <li key={line.bookId} className="flex justify-between gap-6 py-3">
            <span>
              {line.title} <span className="text-muted">× {line.quantity}</span>
              {line.listPrice && <span className="block text-sm font-medium">Flash sale</span>}
            </span>
            <span className="text-right font-medium tabular-nums">
              {line.listPrice && (
                <span className="mr-2 text-sm font-normal text-muted">
                  <span className="sr-only">Giá gốc </span>
                  <s>{formatPrice(line.listPrice * line.quantity)}</s>
                </span>
              )}
              {formatPrice(line.unitPrice * line.quantity)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-y-2 border-t-2 border-ink pt-4 [&_dd]:text-right [&_dd]:tabular-nums">
        <dt>Tiền hàng</dt>
        <dd>{formatPrice(price.subtotal)}</dd>
        {price.memberDiscount > 0 && (
          <>
            <dt>Ưu đãi thành viên</dt>
            <dd>−{formatPrice(price.memberDiscount)}</dd>
          </>
        )}
        {price.codeDiscount > 0 && (
          <>
            <dt>Mã {code}</dt>
            <dd>−{formatPrice(price.codeDiscount)}</dd>
          </>
        )}
        {price.pointsUsed > 0 && (
          <>
            <dt>Đổi {formatNumber(price.pointsUsed)} điểm</dt>
            <dd>−{formatPrice(price.pointsDiscount)}</dd>
          </>
        )}
        <dt>Giao hàng</dt>
        <dd>{feeUnknown ? 'Chưa tính' : price.shippingFee ? formatPrice(price.shippingFee) : 'Miễn phí'}</dd>
        <dt className="text-xl font-extrabold">Tổng cộng</dt>
        <dd className="text-xl font-extrabold">{formatPrice(price.total)}</dd>
      </dl>
    </>
  )
}
