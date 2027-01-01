import { expect, test } from 'vitest'
import type { ShopState } from '../types'
import { promos } from '../data/promos'
import { availableCopies, buyAgain, cartTooBig, cartWithout, placeOrder, pointChanges, quantityInCart, setQuantity, validateRecipient } from './orders'

const empty: ShopState = { cart: [], favorites: [], sold: {}, orders: [], account: null, accountId: null, parked: {} }
const request = {
  id: 'don-1',
  createdAt: '2026-12-28T00:00:00.000Z',
  recipient: { name: 'An', phone: '0900000000', address: 'Hà Nội', note: '' },
  promo: null,
  paymentMethod: 'cod' as const,
  usePoints: false,
  expectedTotal: 89_000,
}

test('quantity never exceeds the copies left', () => {
  expect(quantityInCart(setQuantity(empty, 'may-tinh-nghi-gi', 5), 'may-tinh-nghi-gi')).toBe(1)
  expect(setQuantity(empty, 'tat-den', 1).cart).toEqual([])
})

test('a line holds at most 99 copies, and an order 30', () => {
  const full = { ...empty, sold: { 'so-do': -500, 'chi-pheo': -500 } }
  const most = setQuantity(full, 'so-do', 150)
  expect(quantityInCart(most, 'so-do')).toBe(99)
  // One less is one less, and not at once what an order takes.
  expect(quantityInCart(setQuantity(most, 'so-do', 98), 'so-do')).toBe(98)
  const order = setQuantity(setQuantity(full, 'so-do', 16), 'chi-pheo', 14)
  expect(cartTooBig(order)).toBe(false)
  expect(cartTooBig(setQuantity(order, 'chi-pheo', 15))).toBe(true)
})

test('an order of more than 30 copies is refused', () => {
  const most = setQuantity({ ...empty, sold: { 'so-do': -500 } }, 'so-do', 30)
  expect(placeOrder(most, { ...request, expectedTotal: 30 * 89_000 }).ok).toBe(true)
  const over = placeOrder(setQuantity(most, 'so-do', 31), { ...request, expectedTotal: 31 * 89_000 })
  expect(over).toMatchObject({ ok: false, error: expect.stringContaining('tối đa 30 cuốn') })
})

test('zero removes a line', () => {
  expect(setQuantity(setQuantity(empty, 'so-do', 2), 'so-do', 0).cart).toEqual([])
})

test('only the ordered copies leave the cart', () => {
  const cart = [{ bookId: 'so-do', quantity: 3 }, { bookId: 'chi-pheo', quantity: 1 }, { bookId: 'truyen-kieu', quantity: 2 }]
  expect(cartWithout(cart, [{ bookId: 'so-do', quantity: 2 }, { bookId: 'chi-pheo', quantity: 5 }])).toEqual([{ bookId: 'so-do', quantity: 1 }, { bookId: 'truyen-kieu', quantity: 2 }])
  expect(cartWithout(cart, cart)).toEqual([])
})

test('an order takes stock, empties the cart and keeps a copy of prices', () => {
  const result = placeOrder(setQuantity(empty, 'so-do', 2), { ...request, promo: promos[1], expectedTotal: 148_000 })
  if (!result.ok) throw new Error(result.error)
  expect(result.order).toMatchObject({ subtotal: 178_000, total: 148_000, code: 'NEWMEMBER', tier: null, pointsEarned: 0 })
  expect(result.order.lines).toEqual([{ bookId: 'so-do', title: 'Số đỏ', unitPrice: 89_000, quantity: 2 }])
  expect(result.state.cart).toEqual([])
  expect(availableCopies(result.state, 'so-do')).toBe(6)
})

test('submitting twice creates one order', () => {
  const first = placeOrder(setQuantity(empty, 'so-do', 1), request)
  if (!first.ok) throw new Error(first.error)
  const second = placeOrder(first.state, request)
  expect(second).toMatchObject({ ok: true, state: first.state })
  expect(first.state.orders).toHaveLength(1)
})

test('stock taken by another tab blocks the order', () => {
  const state = { ...setQuantity(empty, 'may-tinh-nghi-gi', 1), sold: { 'may-tinh-nghi-gi': 1 } }
  expect(placeOrder(state, request)).toMatchObject({ ok: false })
})

test('a refused code or an empty cart blocks the order', () => {
  expect(placeOrder(setQuantity(empty, 'so-do', 1), { ...request, promo: promos[1] })).toMatchObject({ ok: false })
  expect(placeOrder(empty, request)).toMatchObject({ ok: false })
})

test('a total that differs from the screen blocks the order', () => {
  expect(placeOrder(setQuantity(empty, 'so-do', 1), { ...request, expectedTotal: 80_100 })).toMatchObject({ ok: false })
})

test('recipient details are checked field by field', () => {
  const valid = { name: 'An', phone: '0900 000 000', address: '1 Tràng Tiền, Hà Nội', note: '' }
  expect(validateRecipient(valid)).toEqual({})
  expect(validateRecipient({ ...valid, phone: '+84900000000' })).toEqual({})
  const parts = { ...valid, address: '1A', ward: '', provinceId: '' }
  expect(Object.keys(validateRecipient(parts))).toEqual(['provinceId', 'ward', 'address'])
  expect(validateRecipient({ ...parts, address: '1 Lê Lợi', ward: 'Bến Thành', provinceId: 'ho-chi-minh' })).toEqual({})
  expect(Object.keys(validateRecipient({ name: '', phone: '0123', address: '', note: '' }))).toEqual(['name', 'phone', 'address'])
})

test('an order bought again joins the cart, and what does not fit is explained', () => {
  const line = (bookId: string, quantity: number) => ({ bookId, title: bookId, unitPrice: 1, quantity })
  // One copy of "may-tinh-nghi-gi" is left, and none of "tat-den".
  const state = { ...empty, cart: [{ bookId: 'so-do', quantity: 1 }], sold: { 'chi-pheo': 0 } }
  const answer = buyAgain(state, [line('so-do', 2), line('may-tinh-nghi-gi', 3), line('tat-den', 1), line('khong-con-trong-danh-muc', 1)])
  expect(answer.map(({ quantity, added, problem }) => [quantity, added, problem])).toEqual([
    [3, 2, ''],
    [1, 1, 'thêm được 1 trên 3 cuốn'],
    [0, 0, 'hết hàng'],
    [0, 0, 'không còn bán'],
  ])
  // Fewer are left than the cart holds: it is not made smaller here.
  const over = { ...empty, cart: [{ bookId: 'may-tinh-nghi-gi', quantity: 4 }] }
  expect(buyAgain(over, [line('may-tinh-nghi-gi', 1)])[0]).toMatchObject({ quantity: 4, added: 0, problem: 'thêm được 0 trên 1 cuốn' })
})

test('points come with the delivery, and a cancelled order gives back what it took', () => {
  const placed = placeOrder(setQuantity(empty, 'so-do', 1), request)
  if (!placed.ok) throw new Error(placed.error)
  const order = { ...placed.order, pointsEarned: 90, pointsUsed: 100 }
  const changes = (status?: 'pending' | 'delivered' | 'cancelled') => pointChanges([{ ...order, status }]).map(({ earned, used }) => [earned, used])
  // Orders kept in the browser have no state, and their points are there at once.
  expect(changes()).toEqual([[90, 100]])
  expect(changes('delivered')).toEqual([[90, 100]])
  expect(changes('pending')).toEqual([[0, 100]])
  expect(changes('cancelled')).toEqual([])
})
