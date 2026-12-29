import { findTier, tiers } from '../data/membership'
import { promos } from '../data/promos'
import type { Promo, ShopState, Voucher } from '../types'
import { formatDate } from './accounts'
import { cartPrice } from './orders'
import { formatPrice } from './pricing'

/** The vouchers of the demo, with the rules that the server applies online. */
export const demoVouchers = (state: ShopState): Voucher[] =>
  promos.map((promo) => {
    const used = state.orders.filter((order) => order.code === promo.code).length
    const { codeError } = cartPrice(state, { promo: { ...promo, minOrder: 0 } })
    const spent = promo.perUserLimit !== null && used >= promo.perUserLimit
    return {
      ...promo,
      refusal: codeError ?? (spent ? `${promo.code} chỉ dùng được ${promo.perUserLimit} lần cho mỗi người, bạn đã dùng hết.` : null),
    }
  })

export const voucherAmount = ({ kind, value }: Promo) => (kind === 'percent' ? `${value}%` : formatPrice(value))

/** The conditions of a code in words, for customers and admins. */
export const voucherTerms = (voucher: Omit<Voucher, 'left' | 'refusal'>) =>
  [
    voucher.maxDiscount !== null && `tối đa ${formatPrice(voucher.maxDiscount)}`,
    voucher.minOrder > 0 && `đơn từ ${formatPrice(voucher.minOrder)}`,
    voucher.minTier !== 'free' && `gói ${findTier(voucher.minTier).name}${voucher.minTier === tiers.at(-1)!.id ? '' : ' trở lên'}`,
    voucher.firstOrderOnly && 'chỉ đơn đầu tiên',
    voucher.perUserLimit !== null && `mỗi người ${voucher.perUserLimit} lần`,
    voucher.startsAt && `từ ngày ${formatDate(voucher.startsAt)}`,
    voucher.expiresAt && `hết hạn ${formatDate(voucher.expiresAt)}`,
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

/** The codes that a tier opens, its own and those of the tiers below. */
export const tierVouchers = (vouchers: Voucher[], tierIndex: number, now: Date) =>
  vouchers.filter(
    ({ minTier, startsAt, left }) =>
      minTier !== 'free' &&
      left !== 0 &&
      (startsAt === null || Date.parse(startsAt) <= now.getTime()) &&
      tiers.findIndex(({ id }) => id === minTier) <= tierIndex,
  )
