import { ebooks } from '../data/ebooks'
import type { tiers } from '../data/membership'
import type { Account } from '../types'
import { canRead } from './reading'

export type Tier = (typeof tiers)[number]

const DAY = 86_400_000
/** A tier can be paid for up to a year ahead. The database has the same limit. */
const FURTHEST = 365 * DAY

export const newPaymentId = () => `GT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

/** What a tier gives beyond another one, in words for the customer. */
export function tierGains(tier: Tier, below: Tier): string[] {
  const opened = ebooks.filter((ebook) => canRead(tier.id, ebook) && !canRead(below.id, ebook))
  return [
    tier.percent > below.percent && `Giảm ${tier.percent}% giá sách`,
    tier.pointRate > below.pointRate && `${tier.pointRate} điểm cho mỗi 10.000đ`,
    opened.length > 0 && `Đọc trọn ebook ${opened.map(({ title }) => title).join(', ')}`,
    tier.questions === null
      ? below.questions !== null && 'Hỏi trợ lý không giới hạn'
      : below.questions !== null && tier.questions > below.questions && `${tier.questions} lượt hỏi trợ lý mỗi ngày`,
  ].filter((gain) => gain !== false)
}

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
