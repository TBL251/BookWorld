import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Tier, TierId } from '../../data/membership'
import { useTiers } from '../../hooks/useStorefront'
import { useVouchers } from '../../hooks/useVouchers'
import { formatPrice } from '../../services/pricing'
import { earlyInWords, ebooksInWords, freeDelivery, pointsInWords } from '../../services/tiers'
import { tierVouchers, voucherInWords } from '../../services/vouchers'

const PRICE = 'Giá cho 30 ngày'
interface Row {
  name: string
  /** One line for each entry. */
  value: (tier: Tier) => string[]
}

/** Every benefit side by side. On a narrow screen it moves inside its own frame. */
export function TierTable({ current }: { current?: TierId }) {
  const tiers = useTiers()
  const { vouchers } = useVouchers()
  const [now] = useState(() => new Date())
  const rows: Row[] = [
    { name: PRICE, value: ({ price }) => [formatPrice(price)] },
    // As they are now: an admin can change the codes of a tier and switch them off.
    ...(vouchers ? [{ name: 'Voucher', value: ({ id }: Tier) => tierVouchers(vouchers, id, now).map(voucherInWords) }] : []),
    { name: 'Giảm giá sách', value: ({ percent }) => (percent > 0 ? [`${percent}%`] : []) },
    { name: 'Miễn phí giao, Hà Nội và miền Bắc', value: (tier) => [freeDelivery(tier).near] },
    { name: 'Miễn phí giao, miền Trung và miền Nam', value: (tier) => [freeDelivery(tier).far] },
    { name: 'Điểm thưởng', value: (tier) => [pointsInWords(tier)] },
    { name: 'Vào flash sale sớm', value: (tier) => (tier.earlyMinutes > 0 ? [earlyInWords(tier)] : []) },
    { name: 'Ebook đọc trọn', value: (tier) => [ebooksInWords(tier)] },
    { name: 'Trợ lý tìm sách', value: () => ['Không giới hạn'] },
  ]

  return (
    <>
      <div role="region" aria-labelledby="compare" tabIndex={0} className="tier-table">
        <table style={{ '--tier-count': tiers.length } as React.CSSProperties}>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Quyền lợi</span>
              </th>
              {tiers.map(({ id, name }) => (
                <th key={id} scope="col" className={id === current ? 'is-current' : ''}>
                  {name}
                  {id === current && <span className="block text-sm font-medium">Đang dùng</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, value }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {tiers.map((tier, index) => {
                  const lines = value(tier)
                  const before = index > 0 ? value(tiers[index - 1]) : lines
                  return (
                    <td key={tier.id} className={`${tier.id === current ? 'is-current' : ''} ${lines.length > 0 ? '' : 'text-muted'}`}>
                      {lines.length > 0
                        ? lines.map((line) => (
                            // Bold where a tier gives more than the one before it.
                            <span key={line} className={`block ${name !== PRICE && !before.includes(line) ? 'font-bold' : ''}`}>
                              {line}
                            </span>
                          ))
                        : 'Không'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 max-w-[47.3em]">
        Mỗi đơn dùng một voucher. Mỗi mã dùng lại được sau 30 ngày kể từ lần dùng trước. 100 điểm đổi được 1.000đ.{' '}
        <Link to="/vouchers" className="font-bold underline underline-offset-4">
          Xem điều kiện voucher
        </Link>
      </p>
    </>
  )
}
