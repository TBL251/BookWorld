import { ebooks } from '../data/ebooks'
import { tiers, type TierId } from '../data/membership'
import type { Account } from '../types'
import { formatPrice } from './pricing'
import { canRead } from './reading'

export type Tier = (typeof tiers)[number]

const DAY = 86_400_000
/** A tier can be paid for up to a year ahead. The database has the same limit. */
const FURTHEST = 365 * DAY

export const newPaymentId = () => `GT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

/** The two amounts that the delivery zones ask for, as in the table `shipping_zones`. */
const NEAR = 300_000
const FAR = 500_000

/** From which amounts a tier has free delivery, near Hà Nội and further away. */
export function freeDelivery({ freeShipShare }: Tier) {
  const from = (amount: number) => (freeShipShare === 0 ? 'Mọi đơn' : `Đơn từ ${formatPrice((amount * freeShipShare) / 100)}`)
  return { near: from(NEAR), far: from(FAR) }
}

/** What must be bought in the thirty days of a tier until its discount on books alone is worth its price. */
export const breakEven = ({ price, percent }: Tier) => Math.ceil((price * 100) / percent)

export interface Gain {
  id: 'percent' | 'delivery' | 'points' | 'ebooks' | 'questions'
  text: string
}

/** What a tier gives beyond another one, or everything it gives, in words for the customer. */
export function tierGains(tier: Tier, below?: Tier): Gain[] {
  const opened = ebooks.filter((ebook) => canRead(tier.id, ebook) && !(below && canRead(below.id, ebook)))
  const { near, far } = freeDelivery(tier)
  const gains: (Gain | false)[] = [
    tier.percent > (below?.percent ?? 0) && { id: 'percent', text: `Giảm ${tier.percent}% giá sách` },
    tier.freeShipShare < (below?.freeShipShare ?? 101) && {
      id: 'delivery',
      text: tier.freeShipShare === 0 ? 'Miễn phí giao mọi đơn' : `Miễn phí giao: ${near.toLowerCase()} ở miền Bắc, ${far.slice('Đơn '.length)} ở nơi khác`,
    },
    tier.pointRate > (below?.pointRate ?? 0) && { id: 'points', text: `${tier.pointRate} điểm cho mỗi 10.000đ` },
    opened.length > 0 && { id: 'ebooks', text: `Đọc trọn ebook ${opened.map(({ title }) => title).join(', ')}` },
    (tier.questions ?? Infinity) > (below ? (below.questions ?? Infinity) : 0) && {
      id: 'questions',
      text: tier.questions === null ? 'Hỏi trợ lý không giới hạn' : `${tier.questions} lượt hỏi trợ lý mỗi ngày`,
    },
  ]
  return gains.filter((gain) => gain !== false)
}

/** The next tier up; undefined at the top. Guests start where the free tier does. */
export const tierAbove = (id: TierId | undefined): Tier | undefined => tiers[tiers.findIndex((tier) => tier.id === (id ?? 'free')) + 1]

/** Whole days left of a paid tier, counting the one that has begun. */
export const daysLeft = (account: Account, now: Date) =>
  account.expiresAt ? Math.max(0, Math.ceil((Date.parse(account.expiresAt) - now.getTime()) / DAY)) : 0

/** The end of the period that a payment made now would buy. The same tier goes on from where it ends. */
export function paidUntil(account: Account | null, tier: Tier, now: Date): Date {
  const from = account?.tier === tier.id && account.expiresAt ? Date.parse(account.expiresAt) : now.getTime()
  return new Date(from + 30 * DAY)
}

export const canPay = (account: Account | null, tier: Tier, now: Date) =>
  paidUntil(account, tier, now).getTime() <= now.getTime() + FURTHEST
