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
