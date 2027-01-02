import { findTier, tiers } from '../data/membership'
import { promos } from '../data/promos'
import type { Order, Promo, ShopState, Voucher } from '../types'
import { formatDate } from './accounts'
import { cartPrice } from './orders'
import { formatPrice } from './pricing'

const clock = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const day = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'numeric', year: 'numeric' })

/** Why someone with these orders has no turn left, in the words of the database. */
function spent({ code, perUserLimit, perUserDays }: Omit<Voucher, 'refusal'>, orders: Order[], now: Date) {
  if (perUserLimit === null) return null
  const period = perUserDays === null ? Infinity : perUserDays * 86_400_000
  const used = orders.filter((order) => order.code === code && Date.parse(order.createdAt) > now.getTime() - period)
  // Newest first: the one that used the last turn.
  const last = used.map(({ createdAt }) => Date.parse(createdAt)).sort((a, b) => b - a)[perUserLimit - 1]
  if (last === undefined) return null
  if (perUserDays === null) return `${code} chỉ dùng được ${perUserLimit} lần cho mỗi người, bạn đã dùng hết.`
  // The minute after it, because the seconds are not shown.
  const again = new Date(last + period + 60_000)
  return `${code} dùng được ${perUserLimit} lần mỗi ${perUserDays} ngày. Bạn dùng lại được từ ${clock.format(again)} ngày ${day.format(again)}.`
}

/** The vouchers of the demo, with the rules that the server applies online. */
export const demoVouchers = (state: ShopState, now = new Date()): Voucher[] =>
  promos.map((promo) => {
    const { codeError } = cartPrice(state, { promo: { ...promo, minOrder: 0 } })
    return { ...promo, refusal: codeError ?? spent(promo, state.orders, now) }
  })

export const voucherAmount = ({ kind, value }: Promo) => (kind === 'percent' ? `${value}%` : formatPrice(value))

/** "22:00 ngày ", or nothing when a code begins or ends together with its day. */
const hourOf = (iso: string, edge: '00:00' | '23:59') => {
  const time = clock.format(new Date(iso))
  return time === edge ? '' : `${time} ngày `
}

/** The conditions of a code in words, for customers and admins. */
export const voucherTerms = (voucher: Omit<Voucher, 'left' | 'refusal'>) =>
  [
    voucher.maxDiscount !== null && `tối đa ${formatPrice(voucher.maxDiscount)}`,
    voucher.minOrder > 0 && `đơn từ ${formatPrice(voucher.minOrder)}`,
    voucher.minTier !== 'free' && `gói ${findTier(voucher.minTier).name}${voucher.minTier === tiers.at(-1)!.id ? '' : ' trở lên'}`,
    voucher.firstOrderOnly && 'chỉ đơn đầu tiên',
    voucher.perUserLimit !== null && `mỗi người ${voucher.perUserLimit} lần${voucher.perUserDays === null ? '' : ` trong ${voucher.perUserDays} ngày`}`,
    voucher.startsAt && `từ ${hourOf(voucher.startsAt, '00:00') || 'ngày '}${formatDate(voucher.startsAt)}`,
    voucher.expiresAt && `hết hạn ${hourOf(voucher.expiresAt, '23:59')}${formatDate(voucher.expiresAt)}`,
  ].filter((term) => typeof term === 'string')

export interface Offer {
  voucher: Voucher
  /** For this cart, right now. */
  discount: number
  /** Why it cannot be used for this cart; empty when it can. */
  reason: string
}

/** What each voucher is worth for the cart, the best one first. */
export function offersFor(state: ShopState, vouchers: Voucher[]): Offer[] {
  return vouchers
    .map((voucher) => {
      const { subtotal, codeDiscount, codeError } = cartPrice(state, { promo: voucher })
      const missing = voucher.minOrder - subtotal
      const reason = voucher.refusal ?? (codeError && missing > 0 ? `Mua thêm ${formatPrice(missing)} để dùng ${voucher.code}.` : codeError)
      return { voucher, discount: codeDiscount, reason: reason ?? '' }
    })
    .sort((a, b) => b.discount - a.discount)
}

/** Whether it can be used by now, and some are left. */
export const hasBegun = ({ startsAt, left }: Voucher, now: Date) => left !== 0 && (startsAt === null || Date.parse(startsAt) <= now.getTime())

/** The codes that a tier has again every thirty days, its own and those of the tiers below. */
export const tierVouchers = (vouchers: Voucher[], tierIndex: number, now: Date) =>
  vouchers.filter((voucher) => voucher.perUserDays === 30 && hasBegun(voucher, now) && tiers.findIndex(({ id }) => id === voucher.minTier) <= tierIndex)

/** "25.000đ cho đơn từ 50.000đ" */
export const voucherInWords = (voucher: Voucher) =>
  [
    (voucher.perUserLimit ?? 1) > 1 && `${voucher.perUserLimit} lần`,
    `${voucherAmount(voucher)}${voucher.maxDiscount === null ? '' : `, tối đa ${formatPrice(voucher.maxDiscount)}`}`,
    voucher.minOrder > 0 && `cho đơn từ ${formatPrice(voucher.minOrder)}`,
  ]
    .filter(Boolean)
    .join(' ')
