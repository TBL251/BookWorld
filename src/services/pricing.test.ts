import { expect, test } from 'vitest'
import { promos } from '../data/promos'
import { calculatePrice } from './pricing'

const promoFor = (code: string) => promos.find((promo) => promo.code === code)

test.each([
  [100_000, 0, '', 0, 100_000],
  [160_000, 0, 'NEWMEMBER', 30_000, 130_000],
  [600_000, 0, 'BOOK10', 50_000, 550_000],
  [200_000, 10, 'BOOK10', 18_000, 162_000],
])('%i with %i%% off and code "%s"', (subtotal, memberPercent, code, codeDiscount, total) => {
  expect(calculatePrice(subtotal, { memberPercent, promo: promoFor(code) })).toMatchObject({ codeDiscount, total, codeError: undefined })
})

test('refused codes leave the total unchanged and say why', () => {
  expect(calculatePrice(149_999, { promo: promos[1] })).toMatchObject({ total: 149_999, codeError: expect.stringContaining('150.000đ') })
  expect(calculatePrice(160_000, { promo: promos[1], hasOrders: true })).toMatchObject({ total: 160_000, codeError: expect.any(String) })
})

test('a code of a tier is refused below it, in the words of the database', () => {
  const price = (code: string, tier?: 'free' | 'silver' | 'gold' | 'platinum') => calculatePrice(200_000, { promo: promoFor(code), tier })
  expect(price('GOLD30')).toMatchObject({ codeDiscount: 0, codeError: 'GOLD30 dành cho gói Gold trở lên.' })
  expect(price('GOLD30', 'silver').codeError).toBe('GOLD30 dành cho gói Gold trở lên.')
  expect(price('GOLD30', 'gold')).toMatchObject({ codeDiscount: 30_000, codeError: undefined })
  expect(price('GOLD30', 'platinum').codeDiscount).toBe(30_000)
  expect(price('PLATINUM60', 'gold').codeError).toBe('PLATINUM60 dành cho gói Platinum.')
})

test.each([
  ['Free', 100_000, 0, 10, '', 100_000, 100],
  ['Gold', 200_000, 10, 15, 'BOOK10', 162_000, 243],
  ['Platinum', 1_000_000, 15, 20, 'BOOK10', 800_000, 1_600],
  ['guest', 160_000, 0, 0, 'NEWMEMBER', 130_000, 0],
])('%s earns points on what is paid', (_, subtotal, memberPercent, pointRate, code, total, pointsEarned) => {
  expect(calculatePrice(subtotal, { memberPercent, pointRate, promo: promoFor(code) })).toMatchObject({ total, pointsEarned })
})

test.each([
  // The balance is the limit: 450 points are four blocks.
  [100_000, 450, 400, 96_000],
  // 20% of 89.000đ is 17.800đ, so 17 blocks.
  [89_000, 2_400, 1_700, 72_000],
  [89_000, 99, 0, 89_000],
])('%i with %i points uses %i', (subtotal, points, pointsUsed, total) => {
  expect(calculatePrice(subtotal, { points, pointRate: 10 })).toMatchObject({
    pointsUsed,
    total,
    pointsEarned: Math.floor(total / 1000),
  })
})

test.each([
  ['a guest', undefined, 300_000, 300_000],
  ['a guest', undefined, 500_000, 500_000],
  ['Free', 100, 300_000, 300_000],
  ['Free', 100, 500_000, 500_000],
  ['Silver', 70, 300_000, 210_000],
  ['Silver', 70, 500_000, 350_000],
  ['Gold', 40, 300_000, 120_000],
  ['Gold', 40, 500_000, 200_000],
])('%s (%s%) in a zone of %i has free delivery from %i', (_, freeShipShare, freeFrom, limit) => {
  const options = { zone: { id: 'x', name: 'X', fee: 15_000, freeFrom, daysMin: 1, daysMax: 2 }, freeShipShare }
  expect(calculatePrice(limit - 1, options).shippingFee).toBe(15_000)
  expect(calculatePrice(limit, options).shippingFee).toBe(0)
})

test('Platinum never pays for delivery', () => {
  const zone = { id: 'x', name: 'X', fee: 35_000, freeFrom: 500_000, daysMin: 1, daysMax: 2 }
  expect(calculatePrice(1, { zone, freeShipShare: 0 })).toMatchObject({ shippingFee: 0, total: 1 })
})

test('shipping is added last, without discounts or points, and is free from the limit', () => {
  const zone = { id: 'x', name: 'X', fee: 15_000, freeFrom: 300_000, daysMin: 1, daysMax: 2 }
  const options = { zone, promo: promos[0], memberPercent: 10, points: 1_000, pointRate: 15 }
  expect(calculatePrice(89_000, options)).toMatchObject({ shippingFee: 15_000, total: 77_090, pointsEarned: 93 })
  expect(calculatePrice(300_000, { zone })).toMatchObject({ shippingFee: 0, total: 300_000 })
  expect(calculatePrice(299_999, { zone })).toMatchObject({ shippingFee: 15_000, total: 314_999 })
  expect(calculatePrice(300_000, { zone, memberPercent: 5 })).toMatchObject({ shippingFee: 15_000, total: 300_000 })
  expect(calculatePrice(100_000)).not.toHaveProperty('shippingFee')
})
