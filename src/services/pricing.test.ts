import { expect, test } from 'vitest'
import { calculatePrice } from './pricing'

test.each([
  [100_000, 0, '', 0, 100_000],
  [160_000, 0, 'NEWMEMBER', 30_000, 130_000],
  [600_000, 0, 'BOOK10', 50_000, 550_000],
  [200_000, 10, 'BOOK10', 18_000, 162_000],
])('%i with %i%% off and code "%s"', (subtotal, memberPercent, code, codeDiscount, total) => {
  expect(calculatePrice(subtotal, { memberPercent, code })).toMatchObject({ codeDiscount, total, codeError: undefined })
})

test('codes ignore case and surrounding spaces', () => {
  expect(calculatePrice(100_000, { code: ' book10 ' }).codeDiscount).toBe(10_000)
})

test('refused codes leave the total unchanged and say why', () => {
  expect(calculatePrice(149_999, { code: 'NEWMEMBER' })).toMatchObject({ total: 149_999, codeError: expect.stringContaining('150.000đ') })
  expect(calculatePrice(160_000, { code: 'NEWMEMBER', hasOrders: true })).toMatchObject({ total: 160_000, codeError: expect.any(String) })
  expect(calculatePrice(160_000, { code: 'SAI' })).toMatchObject({ total: 160_000, codeError: expect.any(String) })
})

test.each([
  ['Free', 100_000, 0, 10, '', 100_000, 100],
  ['Gold', 200_000, 10, 15, 'BOOK10', 162_000, 243],
  ['Platinum', 1_000_000, 15, 20, 'BOOK10', 800_000, 1_600],
  ['guest', 160_000, 0, 0, 'NEWMEMBER', 130_000, 0],
])('%s earns points on what is paid', (_, subtotal, memberPercent, pointRate, code, total, pointsEarned) => {
  expect(calculatePrice(subtotal, { memberPercent, pointRate, code })).toMatchObject({ total, pointsEarned })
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
