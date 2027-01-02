import { ebooks } from '../data/ebooks'
import { allTiers, tierRank, tiers, type Tier, type TierId } from '../data/membership'
import type { Account, Quote } from '../types'
import { formatPrice } from './pricing'
import { canRead } from './reading'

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

/** The highest tier opens every ebook, so also those that come later. */
const opensAll = (tier: Tier) => tier.id === allTiers.at(-1)!.id

/** How many ebooks a tier opens. */
export const ebooksInWords = (tier: Tier) =>
  opensAll(tier) ? 'Tất cả, gồm sách mới' : `${ebooks.filter((ebook) => canRead(tier.id, ebook)).length} cuốn`

/** "×2, bằng 2% tiền sách": a hundred points are worth 1.000đ. */
export const pointsInWords = ({ pointRate }: Tier) => `×${pointRate / allTiers[0].pointRate}, bằng ${pointRate / 10}% tiền sách`

export const earlyInWords = ({ earlyMinutes }: Tier) => (earlyMinutes % 60 === 0 ? `${earlyMinutes / 60} giờ` : `${earlyMinutes} phút`)

export interface Gain {
  id: 'percent' | 'delivery' | 'points' | 'ebooks' | 'early' | 'questions'
  text: string
}

/** What a tier gives beyond another one, or everything it gives, in words for the customer. */
export function tierGains(tier: Tier, below?: Tier): Gain[] {
  const { near, far } = freeDelivery(tier)
  const gains: (Gain | false)[] = [
    tier.percent > (below?.percent ?? 0) && {
      id: 'percent',
      text: `Giảm ${tier.percent}% giá sách${below?.percent ? `, thay vì ${below.percent}%` : ''}`,
    },
    tier.freeShipShare < (below?.freeShipShare ?? 101) && {
      id: 'delivery',
      text: tier.freeShipShare === 0 ? 'Miễn phí giao mọi đơn' : `Miễn phí giao: ${near.toLowerCase()} ở miền Bắc, ${far.slice('Đơn '.length)} ở nơi khác`,
    },
    tier.pointRate > (below?.pointRate ?? 0) && { id: 'points', text: `Điểm thưởng ${pointsInWords(tier)}` },
    ebooks.some((ebook) => canRead(tier.id, ebook) && !(below && canRead(below.id, ebook))) && {
      id: 'ebooks',
      text: opensAll(tier) ? 'Đọc trọn mọi ebook, gồm sách mới' : `Đọc trọn ${ebooksInWords(tier)} ebook`,
    },
    tier.earlyMinutes > (below?.earlyMinutes ?? 0) && { id: 'early', text: `Vào flash sale sớm ${earlyInWords(tier)}` },
    !below && { id: 'questions', text: 'Hỏi trợ lý tìm sách không giới hạn' },
  ]
  return gains.filter((gain) => gain !== false)
}

/** The next tier up; undefined at the top. Guests start where the free tier does. */
export const tierAbove = (id: TierId | undefined): Tier | undefined => tiers.find((tier) => tierRank(tier.id) > tierRank(id ?? 'free'))

/** Whole days left of a paid tier, counting the one that has begun. */
export const daysLeft = (account: Account, now: Date) =>
  account.expiresAt ? Math.max(0, Math.ceil((Date.parse(account.expiresAt) - now.getTime()) / DAY)) : 0

/**
 * What a paid tier costs this person now, or null when it cannot be bought: the free one, a hidden one, a lower one while a dearer
 * one runs, or the same one for more than a year ahead. The server has the same rules in `tier_quote`, and its answer counts.
 */
export function quote(account: Account | null, tier: Tier, now: Date): Quote | null {
  if (tier.price === 0 || tier.hidden) return null
  if (account?.quotes) return account.quotes[tier.id] ?? null
  const current = allTiers.find(({ id }) => id === account?.tier) ?? allTiers[0]
  const until = (from: number, days: number) => new Date(from + days * DAY).toISOString()
  if (account?.expiresAt && current.id === tier.id) {
    const end = Date.parse(account.expiresAt)
    return end + 30 * DAY > now.getTime() + FURTHEST ? null : { price: tier.price, credit: 0, endsAt: until(end, 30) }
  }
  if (tier.price < current.price) return null
  // A day that has begun counts, and less than 1.000đ does not.
  const credit = account ? Math.floor((current.price * daysLeft(account, now)) / 30_000) * 1000 : 0
  // Someone who paid months ahead gets more days for what is over.
  const more = Math.floor((Math.max(0, credit - tier.price) * 30) / tier.price)
  return { price: Math.max(0, tier.price - credit), credit, endsAt: until(now.getTime(), 30 + more) }
}
