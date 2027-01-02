import { expect, test } from 'vitest'
import type { ShopState, Voucher } from '../types'
import { switchAccount } from './accounts'
import { cartPrice, placeOrder, setQuantity } from './orders'
import { demoVouchers, offersFor, tierVouchers, voucherInWords, voucherTerms } from './vouchers'

const now = new Date('2026-12-29T03:00:00.000Z')
const guest: ShopState = { cart: [], favorites: [], sold: {}, orders: [], account: null, accountId: null, parked: {} }
/** Minh is on the gold tier and has ordered nothing yet. */
const minh = switchAccount(guest, 'minh', now).state
const find = (vouchers: Voucher[], code: string) => vouchers.find((voucher) => voucher.code === code)!

test('offers show what the cart really saves, the best one first', () => {
  const state = setQuantity(minh, 'so-do', 3)
  const offers = offersFor(state, demoVouchers(state))
  expect(offers.filter(({ reason }) => !reason).map(({ voucher, discount }) => [voucher.code, discount])).toEqual([
    ['GOLD40', 40_000],
    ['NEWMEMBER', 30_000],
    ['SILVER25', 25_000],
    ['BOOK10', 10_000],
  ])
  for (const { voucher, discount } of offers) expect(cartPrice(state, { promo: voucher }).codeDiscount).toBe(discount)
  expect(offers.at(-1)).toMatchObject({ voucher: { code: 'PLATINUM60' }, reason: 'PLATINUM60 dành cho gói Platinum.' })
})

test('a cart that is too small is told how much is missing', () => {
  const state = setQuantity(minh, 'so-do', 1)
  const reasons = Object.fromEntries(offersFor(state, demoVouchers(state)).map(({ voucher, reason }) => [voucher.code, reason]))
  expect(reasons).toMatchObject({ BOOK10: '', SILVER25: '', GOLD40: 'Mua thêm 111.000đ để dùng GOLD40.' })
})

test('a demo voucher is used once in thirty days', () => {
  const state = setQuantity(minh, 'so-do', 3)
  const promo = find(demoVouchers(state, now), 'GOLD40')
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
  const after = demoVouchers(result.state, now)
  expect(find(after, 'GOLD40').refusal).toBe('GOLD40 dùng được 1 lần mỗi 30 ngày. Bạn dùng lại được từ 10:01 ngày 28/1/2027.')
  const later = (seconds: number) => new Date(now.getTime() + 30 * 86_400_000 + seconds * 1000)
  expect(find(demoVouchers(result.state, later(-1)), 'GOLD40').refusal).toContain('10:01 ngày 28/1/2027')
  expect(find(demoVouchers(result.state, later(0)), 'GOLD40').refusal).toBeNull()
  expect(find(after, 'NEWMEMBER').refusal).toBe('NEWMEMBER chỉ dùng cho đơn đầu tiên.')
  expect(find(after, 'SILVER25').refusal).toBeNull()
})

test('a tier has its own codes and those below every month, once they have begun and while some are left', () => {
  const all = demoVouchers(guest)
  const codes = (vouchers: Voucher[], tier: string) => tierVouchers(vouchers, tier, now).map(({ code }) => code)
  expect(['free', 'silver', 'gold', 'platinum'].map((tier) => codes(all, tier))).toEqual([
    ['BOOK10'], ['BOOK10', 'SILVER25'], ['BOOK10', 'SILVER25', 'GOLD40'], ['BOOK10', 'SILVER25', 'GOLD40', 'PLATINUM60'],
  ])
  const gone = [{ ...find(all, 'GOLD40'), left: 0 }, { ...find(all, 'SILVER25'), startsAt: '2027-01-01T00:00:00Z' }, { ...find(all, 'PLATINUM60'), perUserDays: null }]
  expect(codes(gone, 'platinum')).toEqual([])
  expect(['BOOK10', 'GOLD40'].map((code) => voucherInWords(find(all, code)))).toEqual(['10%, tối đa 10.000đ', '40.000đ cho đơn từ 200.000đ'])
  expect(voucherInWords({ ...find(all, 'GOLD40'), perUserLimit: 2 })).toBe('2 lần 40.000đ cho đơn từ 200.000đ')
})

test('the terms say everything that limits a voucher', () => {
  const voucher = { ...find(demoVouchers(guest), 'GOLD40'), maxDiscount: 20_000, firstOrderOnly: true, startsAt: '2026-12-31T17:00:00Z', expiresAt: '2027-01-31T16:59:59Z' }
  expect(voucherTerms({ ...voucher, perUserDays: null })).toContain('mỗi người 1 lần')
  expect(voucherTerms(voucher)).toEqual([
    'tối đa 20.000đ', 'đơn từ 200.000đ', 'gói Gold trở lên', 'chỉ đơn đầu tiên', 'mỗi người 1 lần trong 30 ngày', 'từ ngày 1 tháng 1, 2027', 'hết hạn 31 tháng 1, 2027',
  ])
})

test('a voucher that begins or ends within a day says the hour', () => {
  const voucher = { ...find(demoVouchers(guest), 'BOOK10'), maxDiscount: null, perUserLimit: null, startsAt: '2027-01-02T13:00:00Z', expiresAt: '2027-01-02T15:00:00Z' }
  expect(voucherTerms(voucher)).toEqual(['từ 20:00 ngày 2 tháng 1, 2027', 'hết hạn 22:00 ngày 2 tháng 1, 2027'])
  // As the field for date and time gives the end of a day, without seconds.
  expect(voucherTerms({ ...voucher, startsAt: null, expiresAt: '2027-01-31T16:59:00Z' })).toEqual(['hết hạn 31 tháng 1, 2027'])
})
