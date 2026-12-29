import { expect, test } from 'vitest'
import type { ShopState } from '../types'
import { changeTier, expireMembership, saveProfile, setFavorite, switchAccount } from './accounts'
import { cartPrice, findOrder, placeOrder, setQuantity } from './orders'

const now = new Date('2026-12-28T03:00:00.000Z')
const later = (days: number) => new Date(now.getTime() + days * 86_400_000)
const guest: ShopState = { cart: [], favorites: [], sold: {}, orders: [], account: null, accountId: null, parked: {} }
const use = (state: ShopState, id: string | null, at = now) => switchAccount(state, id, at).state

const buy = (state: ShopState, id: string, usePoints = false) => {
  const result = placeOrder(state, {
    id,
    createdAt: now.toISOString(),
    recipient: { name: 'An', phone: '0900000000', address: 'Hà Nội', note: '' },
    promo: null,
    paymentMethod: 'cod',
    usePoints,
    expectedTotal: cartPrice(state, { usePoints }).total,
  })
  if (!result.ok) throw new Error(result.error)
  return result
}

test('a paid tier lasts 30 days, then becomes free once', () => {
  const gold = changeTier(use(guest, 'linh'), 'gold', now)
  expect(gold.account).toMatchObject({ tier: 'gold', expiresAt: later(30).toISOString() })
  expect(expireMembership(gold, later(29))).toBe(gold)

  const expired = expireMembership(gold, later(31))
  expect(expired.account).toMatchObject({ tier: 'free', expiresAt: null, startedAt: later(30).toISOString() })
  expect(expired.account!.history[0]).toMatchObject({ tier: 'free', expired: true })
  expect(expireMembership(expired, later(60))).toBe(expired)
})

test('a higher tier starts a new period and costs the difference, a lower one is refused; free starts at once', () => {
  const minh = use(guest, 'minh')
  // Twenty days of 39.000đ are left on the first day.
  expect(changeTier(minh, 'platinum', now).account).toMatchObject({ tier: 'platinum', startedAt: now.toISOString(), expiresAt: later(30).toISOString(), history: [{ price: 63_000 }, {}] })
  expect(changeTier(minh, 'silver', later(5))).toBe(minh)
  expect(changeTier(minh, 'free', now).account).toMatchObject({ tier: 'free', expiresAt: null })
  expect(changeTier(guest, 'gold', now)).toBe(guest)
})

test('paying for the same tier adds a period, and one payment counts once', () => {
  const gold = changeTier(use(guest, 'linh'), 'gold', now, 'GT-00000001')
  const longer = changeTier(gold, 'gold', later(10), 'GT-00000002')
  expect(longer.account).toMatchObject({ tier: 'gold', startedAt: now.toISOString(), expiresAt: later(60).toISOString() })
  expect(longer.account!.history[0]).toMatchObject({ tier: 'gold', price: 39_000, paymentId: 'GT-00000002' })
  expect(changeTier(longer, 'gold', later(10), 'GT-00000002')).toBe(longer)
})

test('an account that expired while another was active opens as free', () => {
  const back = use(use(use(guest, 'an'), 'linh'), 'an', later(2))
  expect(back.account!.tier).toBe('free')
})

test('the cart price follows the tier at once', () => {
  const cart = setQuantity(use(guest, 'linh'), 'quan-nho-co-lai', 2)
  expect(cartPrice(cart).total).toBe(298_000)
  expect(cartPrice(changeTier(cart, 'platinum', now)).total).toBe(253_300)
})

test('an order moves points and keeps its own tier after a change', () => {
  const minh = setQuantity(use(guest, 'minh'), 'so-do', 1)
  // 89.000đ less 10% is 80.100đ; 20% of that allows 16 blocks of points.
  const { order, state } = buy(minh, 'a', true)
  expect(order).toMatchObject({ tier: 'gold', pointsUsed: 1_600, total: 64_100, pointsEarned: 192 })
  expect(state.account!.points).toBe(2_400 - 1_600 + 192)
  expect(changeTier(state, 'free', now).orders[0]).toEqual(order)
})

test('the guest cart moves into the account, limited by stock', () => {
  let state = setQuantity(use(guest, 'linh'), 'may-tinh-nghi-gi', 1)
  state = use(state, null)
  expect(state.cart).toEqual([])
  state = setQuantity(setQuantity(state, 'may-tinh-nghi-gi', 1), 'so-do', 2)

  const merged = switchAccount(state, 'linh', now)
  expect(merged.reduced).toBe(true)
  expect(merged.state.cart).toEqual([
    { bookId: 'may-tinh-nghi-gi', quantity: 1 },
    { bookId: 'so-do', quantity: 2 },
  ])
  expect(use(merged.state, null).cart).toEqual([])
})

test('favorites stay with their account, newest first', () => {
  const linh = setFavorite(setFavorite(use(guest, 'linh'), 'so-do', true), 'chi-pheo', true)
  expect(linh.favorites).toEqual(['chi-pheo', 'so-do'])
  expect(setFavorite(linh, 'so-do', true)).toBe(linh)
  expect(use(linh, 'minh').favorites).toEqual([])
  expect(use(linh, null).favorites).toEqual([])
  expect(use(use(linh, null), 'linh').favorites).toEqual(['chi-pheo', 'so-do'])
  expect(setFavorite(linh, 'chi-pheo', false).favorites).toEqual(['so-do'])
})

test('accounts keep separate carts, orders and points; stock is shared', () => {
  const linh = buy(setQuantity(use(guest, 'linh'), 'so-do', 1), 'cua-linh').state
  const minh = use(setQuantity(linh, 'chi-pheo', 1), 'minh')
  expect(minh).toMatchObject({ cart: [], orders: [], sold: { 'so-do': 1 } })
  expect(findOrder(minh, 'cua-linh')).toBeUndefined()
  expect(use(minh, 'linh')).toMatchObject({ cart: [{ bookId: 'chi-pheo', quantity: 1 }], account: { points: 89 } })
})

test('a guest order stays reachable and is not added to the account', () => {
  const linh = use(buy(setQuantity(guest, 'so-do', 1), 'cua-khach').state, 'linh')
  expect(linh.orders).toEqual([])
  expect(findOrder(linh, 'cua-khach')).toBeDefined()
})

test('unknown accounts are ignored and profiles belong to the account', () => {
  expect(use(guest, 'ai-do')).toBe(guest)
  const profile = { name: 'Mới', phone: '0900000001', address: 'Địa chỉ mới' }
  expect(use(use(saveProfile(use(guest, 'linh'), profile), null), 'linh').account!.profile).toEqual(profile)
})
