import { useState } from 'react'
import { ebooks } from '../../data/ebooks'
import { tiers, type TierId } from '../../data/membership'
import { formatPrice } from '../../services/pricing'
import { canRead } from '../../services/reading'
import { useVouchers } from '../../hooks/useVouchers'
import { tierVouchers } from '../../services/vouchers'
import { freeDelivery, type Tier } from '../../services/tiers'

const PRICE = 'Giá cho 30 ngày'
const rows: { name: string; value: (tier: Tier) => string }[] = [
  { name: PRICE, value: ({ price }) => formatPrice(price) },
  { name: 'Giảm giá sách', value: ({ percent }) => (percent > 0 ? `${percent}%` : 'Không') },
  { name: 'Miễn phí giao, Hà Nội và miền Bắc', value: (tier) => freeDelivery(tier).near },
  { name: 'Miễn phí giao, miền Trung và miền Nam', value: (tier) => freeDelivery(tier).far },
  { name: 'Điểm cho mỗi 10.000đ', value: ({ pointRate }) => String(pointRate) },
  { name: 'Lượt hỏi trợ lý mỗi ngày', value: ({ questions }) => (questions === null ? 'Không giới hạn' : String(questions)) },
  ...ebooks.map((ebook) => ({
    name: `Ebook ${ebook.title}, ${ebook.author}`,
    value: ({ id }: Tier) => (canRead(id, ebook) ? 'Trọn cuốn' : 'Đọc thử'),
  })),
]

/** Every benefit side by side. On a narrow screen it moves inside its own frame. */
export function TierTable({ current }: { current?: TierId }) {
  const { vouchers } = useVouchers()
  const [now] = useState(() => new Date())
  // As they are now: an admin can add codes for a tier and switch them off.
  const codes = (tier: Tier) => tierVouchers(vouchers ?? [], tiers.findIndex(({ id }) => id === tier.id), now).map(({ code }) => code).join(', ')
  const shown = codes(tiers.at(-1)!) ? [...rows, { name: 'Voucher riêng', value: (tier: Tier) => codes(tier) || 'Không' }] : rows

  return (
    <div role="region" aria-labelledby="compare" tabIndex={0} className="tier-table">
      <table>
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
          {shown.map(({ name, value }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {tiers.map((tier, index) => {
                const text = value(tier)
                // Bold where a tier gives more than the one before it.
                const better = index > 0 && name !== PRICE && text !== value(tiers[index - 1])
                return (
                  <td key={tier.id} className={`${tier.id === current ? 'is-current' : ''} ${better ? 'font-bold' : ''} ${text === 'Đọc thử' || text === 'Không' ? 'text-muted' : ''}`}>
                    {text}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
