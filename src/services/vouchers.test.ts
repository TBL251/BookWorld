import { expect, test } from 'vitest'
import type { ShopState, Voucher } from '../types'
import { switchAccount } from './accounts'
import { cartPrice, placeOrder, setQuantity } from './orders'
import { demoVouchers, offersFor, tierVouchers, voucherTerms } from './vouchers'

const now = new Date('2026-12-29T03:00:00.000Z')
const guest: ShopState = { cart: [], favorites: [], sold: {}, orders: [], account: null, accountId: null, parked: {} }
/** Minh is on the gold tier and has ordered nothing yet. */
const minh = switchAccount(guest, 'minh', now).state
const find = (vouchers: Voucher[], code: string) => vouchers.find((voucher) => voucher.code === code)!

test('offers show what the cart really saves, the best one first', () => {
  const state = setQuantity(minh, 'so-do', 2)
  const offers = offersFor(state, demoVouchers(state))
  expect(offers.filter(({ reason }) => !reason).map(({ voucher, discount }) => [voucher.code, discount])).toEqual([
    ['NEWMEMBER', 30_000],
    ['GOLD30', 30_000],
    ['BOOK10', 16_020],
    ['SILVER15', 15_000],
  ])
  for (const { voucher, discount } of offers) expect(cartPrice(state, { promo: voucher }).codeDiscount).toBe(discount)
  expect(offers.at(-1)).toMatchObject({ voucher: { code: 'PLATINUM60' }, reason: 'PLATINUM60 dành cho gói Platinum.' })
})

test('a cart that is too small is told how much is missing', () => {
  const state = setQuantity(minh, 'so-do', 1)
  const reasons = Object.fromEntries(offersFor(state, demoVouchers(state)).map(({ voucher, reason }) => [voucher.code, reason]))
  expect(reasons).toMatchObject({ BOOK10: '', SILVER15: 'Mua thêm 11.000đ để dùng SILVER15.', GOLD30: 'Mua thêm 61.000đ để dùng GOLD30.' })
})

test('a demo voucher is used once', () => {
  const state = setQuantity(minh, 'so-do', 2)
  const promo = find(demoVouchers(state), 'GOLD30')
  const result = placeOrder(state, {
    id: 'don-1',
    createdAt: now.toISOString(),
    recipient: { name: 'An', phone: '0900000000', address: 'Hà Nội', note: '' },
    promo,
    usePoints: false,
    paymentMethod: 'cod',
    expectedTotal: cartPrice(state, { promo }).total,
  })
  if (!result.ok) throw new Error(result.error)
  const after = demoVouchers(result.state)
  expect(find(after, 'GOLD30').refusal).toBe('GOLD30 chỉ dùng được 1 lần cho mỗi người, bạn đã dùng hết.')
  expect(find(after, 'NEWMEMBER').refusal).toBe('NEWMEMBER chỉ dùng cho đơn đầu tiên.')
  expect(find(after, 'SILVER15').refusal).toBeNull()
})

test('a tier opens its own codes and those below, once they have begun and while some are left', () => {
  const all = demoVouchers(guest)
  const codes = (vouchers: Voucher[], index: number) => tierVouchers(vouchers, index, now).map(({ code }) => code)
  expect([0, 1, 2, 3].map((index) => codes(all, index))).toEqual([[], ['SILVER15'], ['SILVER15', 'GOLD30'], ['SILVER15', 'GOLD30', 'PLATINUM60']])
  expect(codes([{ ...find(all, 'GOLD30'), left: 0 }, { ...find(all, 'SILVER15'), startsAt: '2027-01-01T00:00:00Z' }], 3)).toEqual([])
})

test('the terms say everything that limits a voucher', () => {
  const voucher = { ...find(demoVouchers(guest), 'GOLD30'), maxDiscount: 20_000, firstOrderOnly: true, startsAt: '2026-12-31T17:00:00Z', expiresAt: '2027-01-31T16:59:59Z' }
  expect(voucherTerms(voucher)).toEqual([
    'tối đa 20.000đ', 'đơn từ 150.000đ', 'gói Gold trở lên', 'chỉ đơn đầu tiên', 'mỗi người 1 lần', 'từ ngày 1 tháng 1, 2027', 'hết hạn 31 tháng 1, 2027',
  ])
})
