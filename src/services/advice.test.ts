import { expect, test } from 'vitest'
import { books } from '../data/books'
import { promos } from '../data/promos'
import type { ShippingZone, Voucher } from '../types'
import { adviseTier, averagePrice, worth, type Habit } from './advice'

const now = new Date('2026-12-29T03:00:00Z')
const vouchers: Voucher[] = promos.map((promo) => ({ ...promo, refusal: null }))
const near: ShippingZone = { id: 'ha-noi', name: 'Hà Nội', fee: 15_000, freeFrom: 300_000, daysMin: 1, daysMax: 2 }
const south: ShippingZone = { id: 'nam', name: 'Miền Nam', fee: 35_000, freeFrom: 500_000, daysMin: 3, daysMax: 5 }
const advise = (count: number, orders: number, zone?: ShippingZone, more: Partial<Habit> = {}, codes = vouchers) =>
  adviseTier({ books: count, orders, zone, hasOrders: true, ...more }, codes, averagePrice(books), now)
const hundreds = (value: number) => Math.round(value / 100) * 100
const worths = (...habit: Parameters<typeof advise>) => {
  const { savings } = advise(...habit)
  return [savings.silver, savings.gold, savings.platinum].map((saving) => hundreds(worth(saving)))
}

test('the average book of the store', () => {
  expect(averagePrice(books)).toBe(115_000)
  // Every book can be taken off the shelves.
  expect(averagePrice([])).toBe(0)
})

test.each([
  [1, 1, near, 'silver', [6_400, -11_200, -39_900]],
  [2, 1, near, 'gold', [28_200, 31_800, 13_700]],
  [3, 1, near, 'gold', [19_900, 30_300, 18_700]],
  [4, 2, near, 'platinum', [66_500, 98_000, 107_100]],
  [6, 3, near, 'platinum', [95_100, 149_600, 186_200]],
  [1, 1, south, 'silver', [6_400, -11_200, -19_900]],
  [2, 1, south, 'gold', [13_200, 51_800, 33_700]],
  [3, 1, south, 'gold', [19_900, 65_300, 53_700]],
  [4, 2, south, 'platinum', [36_500, 138_000, 147_100]],
  [6, 3, south, 'platinum', [50_100, 209_600, 246_200]],
  // The same four books in one, two and three orders.
  [4, 1, near, 'gold', [26_700, 43_700, 38_700]],
  [4, 3, near, 'platinum', [51_500, 92_700, 117_100]],
] as const)('%i books in %i orders', (count, orders, zone, best, expected) => {
  expect(advise(count, orders, zone).best).toBe(best)
  // To 100đ: the plan was rounded the same way.
  worths(count, orders, zone).forEach((value, index) => expect(Math.abs(value - expected[index])).toBeLessThanOrEqual(100))
})

test('someone without an order yet has the code for a first order on the free tier too', () => {
  const { savings, best } = advise(2, 1, near, { hasOrders: false })
  expect(best).toBe('silver')
  expect([savings.silver, savings.gold, savings.platinum].map((saving) => hundreds(worth(saving)))).toEqual([13_300, 12_000, -6_100])
  // One book is too small for that code.
  expect(advise(1, 1, near, { hasOrders: false })).toEqual(advise(1, 1, near))
})

test('money and points are told apart', () => {
  expect(advise(2, 1, near).savings.gold).toEqual({ money: 29_000, points: 281 })
  expect(advise(2, 1, near).savings.free).toEqual({ money: 0, points: 0 })
})

test('codes that do not come back every month, have run out or have not begun are not counted on', () => {
  const extra = (changes: Partial<Voucher>): Voucher[] => [...vouchers, { ...vouchers[0], code: 'THEM', kind: 'fixed', value: 50_000, maxDiscount: null, minTier: 'gold', ...changes }]
  const usual = worths(2, 1, near)
  for (const changes of [{ perUserDays: null }, { perUserDays: 90 }, { left: 0 }, { startsAt: '2027-01-01T00:00:00Z' }]) {
    expect(worths(2, 1, near, {}, extra(changes)), JSON.stringify(changes)).toEqual(usual)
  }
  expect(worths(2, 1, near, {}, extra({}))[1]).toBeGreaterThan(usual[1])
})
