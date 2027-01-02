import { findTier, tiers, type TierId } from '../data/membership'
import type { Price, Promo, ShippingZone } from '../types'

interface PriceOptions {
  promo?: Promo | null
  hasOrders?: boolean
  /** Decides which codes may be used. */
  tier?: TierId
  memberPercent?: number
  /** Balance to redeem from; zero when the customer does not want to use points. */
  points?: number
  /** Points per 10.000đ paid; zero for guests. */
  pointRate?: number
  /** Where the order goes. Without it the price has no shipping. */
  zone?: ShippingZone
  /** Of the tier; guests pay for delivery like the free tier. */
  freeShipShare?: number
}

const POINT_BLOCK = 100
const POINT_BLOCK_VALUE = 1_000

export const normalizeCode = (code: string) => code.trim().toUpperCase()

const formatter = new Intl.NumberFormat('vi-VN')
export const formatNumber = (value: number) => formatter.format(value)
const numerals = ['Không', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười']
/** "Tám" for 8, to begin a sentence with; digits above ten. */
export const countInWords = (count: number) => numerals[count] ?? formatNumber(count)
export const formatPrice = (amount: number) => `${formatNumber(amount)}đ`

/** Why the code does not fit this cart. The database gives the same reasons in the same words. */
function refusal(promo: Promo, subtotal: number, hasOrders: boolean, tier: TierId) {
  const lowest = findTier(promo.minTier)
  if (findTier(tier).price < lowest.price) return `${promo.code} dành cho gói ${lowest.name}${lowest === tiers.at(-1) ? '' : ' trở lên'}.`
  if (promo.firstOrderOnly && hasOrders) return `${promo.code} chỉ dùng cho đơn đầu tiên.`
  if (subtotal < promo.minOrder) return `${promo.code} cần tổng tiền hàng từ ${formatPrice(promo.minOrder)}.`
}

/** What the books must cost for free delivery, after the discount of the tier and before codes and points. */
export const freeShippingFrom = (zone: ShippingZone, share: number) => Math.floor((zone.freeFrom * share) / 100)

/** All amounts are whole đồng, rounded down at each step. Same rules as place_order in the database. */
export function calculatePrice(
  subtotal: number,
  { promo, hasOrders = false, tier = 'free', memberPercent = 0, points = 0, pointRate = 0, zone, freeShipShare = 100 }: PriceOptions = {},
): Price & { codeError?: string } {
  const memberDiscount = Math.floor((subtotal * memberPercent) / 100)
  const remaining = subtotal - memberDiscount

  const codeError = promo ? refusal(promo, subtotal, hasOrders, tier) : undefined
  let codeDiscount = 0
  if (promo && !codeError) {
    codeDiscount =
      promo.kind === 'percent'
        ? Math.min(promo.maxDiscount ?? remaining, Math.floor((remaining * promo.value) / 100))
        : Math.min(promo.value, remaining)
  }

  // Points come last, in blocks of 100, for at most 20% of what is left.
  const afterCode = remaining - codeDiscount
  const blocks = Math.min(Math.floor(points / POINT_BLOCK), Math.floor(afterCode / 5 / POINT_BLOCK_VALUE))
  const pointsDiscount = blocks * POINT_BLOCK_VALUE
  const goods = afterCode - pointsDiscount
  // No discount applies to shipping, and it earns no points. A code or points never cost someone the free delivery.
  const shippingFee = zone && (remaining >= freeShippingFrom(zone, freeShipShare) ? 0 : zone.fee)

  return {
    subtotal,
    memberDiscount,
    codeDiscount,
    pointsUsed: blocks * POINT_BLOCK,
    pointsDiscount,
    ...(shippingFee !== undefined && { shippingFee }),
    total: goods + (shippingFee ?? 0),
    pointsEarned: Math.floor((goods * pointRate) / 10_000),
    codeError,
  }
}
