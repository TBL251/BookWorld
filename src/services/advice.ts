import { tiers, type TierId } from '../data/membership'
import type { Book, ShippingZone, Voucher } from '../types'
import { calculatePrice } from './pricing'
import { hasBegun } from './vouchers'
import type { Tier } from './tiers'

/** How someone buys in a month. */
export interface Habit {
  books: number
  orders: number
  /** Without it no delivery is counted. */
  zone?: ShippingZone
  /** Whoever has none yet can still use the codes for a first order. */
  hasOrders: boolean
}

export interface Saving {
  /** Against the free tier, with the price of the tier taken off. Negative when it costs more than it gives. */
  money: number
  points: number
}

export const averagePrice = (books: Book[]) => Math.round(books.reduce((sum, { price }) => sum + price, 0) / books.length / 1000) * 1000

/** A hundred points are worth 1.000đ. */
export const worth = ({ money, points }: Saving) => money + points * 10

const rank = (id: TierId) => tiers.findIndex((tier) => tier.id === id)

/** What a month costs and earns with a tier, when the best code that is left goes to each order, the largest first. */
function month(tier: Tier, { books, orders, zone, hasOrders }: Habit, vouchers: Voucher[], price: number, now: Date) {
  // Codes for one order in a lifetime do not come back every month.
  const turns = new Map(
    vouchers
      .filter((voucher) => hasBegun(voucher, now) && rank(voucher.minTier) <= rank(tier.id))
      .filter(({ firstOrderOnly, perUserLimit, perUserDays }) => (firstOrderOnly ? !hasOrders : perUserLimit === null || (perUserDays !== null && perUserDays <= 30)))
      .map((voucher) => [voucher, voucher.firstOrderOnly ? 1 : (voucher.perUserLimit ?? Infinity)]),
  )
  const sum = { money: -tier.price, points: 0 }
  for (let order = 0; order < orders; order++) {
    const copies = Math.floor(books / orders) + (order < books % orders ? 1 : 0)
    const pay = (promo: Voucher | null) =>
      calculatePrice(copies * price, { promo, zone, tier: tier.id, memberPercent: tier.percent, pointRate: tier.pointRate, freeShipShare: tier.freeShipShare })
    let best = { voucher: null as Voucher | null, ...pay(null) }
    for (const [voucher, left] of turns) {
      const other = pay(voucher)
      if (left > 0 && !other.codeError && other.total < best.total) best = { voucher, ...other }
    }
    if (best.voucher) turns.set(best.voucher, turns.get(best.voucher)! - 1)
    sum.money -= best.total
    sum.points += best.pointsEarned
  }
  return sum
}

/** What each tier saves someone who buys like that, and the best one. */
export function adviseTier(habit: Habit, vouchers: Voucher[], price: number, now: Date) {
  const months = tiers.map((tier) => month(tier, habit, vouchers, price, now))
  const savings = Object.fromEntries(
    tiers.map(({ id }, index) => [id, { money: months[index].money - months[0].money, points: months[index].points - months[0].points }]),
  ) as Record<TierId, Saving>
  const best = tiers.reduce<TierId>((found, { id }) => (worth(savings[id]) > worth(savings[found]) ? id : found), 'free')
  return { savings, best }
}
