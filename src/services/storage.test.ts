import { beforeEach, expect, test, vi } from 'vitest'
import type { ShopState } from '../types'
import { switchAccount } from './accounts'
import { loadShop, OLD_SHOP_KEY, onShopChangedElsewhere, resetShop, saveShop, SHOP_KEY } from './storage'

let refuseWrites = false

/** Keeps entries as own properties, like the real localStorage. */
class FakeStorage {
  [key: string]: unknown
  getItem(key: string) {
    return Object.hasOwn(this, key) ? this[key] : null
  }
  setItem(key: string, value: string) {
    if (refuseWrites) throw new Error('QuotaExceededError')
    this[key] = value
  }
  removeItem(key: string) {
    delete this[key]
  }
}

beforeEach(() => {
  refuseWrites = false
  vi.stubGlobal('localStorage', new FakeStorage())
  resetShop()
})

const empty: ShopState = { cart: [], favorites: [], sold: {}, orders: [], account: null, accountId: null, parked: {} }
const state: ShopState = { ...empty, cart: [{ bookId: 'so-do', quantity: 2 }], sold: { 'chi-pheo': 1 } }

test('saves and loads', () => {
  expect(saveShop(state)).toBe(true)
  expect(loadShop()).toEqual({ state, recovered: false })
})

test.each([
  '{hỏng',
  'null',
  '{"cart":{}}',
  JSON.stringify({ ...state, cart: [{ bookId: 'so-do', quantity: -1 }] }),
  JSON.stringify({ ...state, accountId: 'minh' }),
  JSON.stringify({ ...state, favorites: [1] }),
  JSON.stringify({ ...state, parked: { minh: { cart: [], orders: [], account: { points: 'nhiều' } } } }),
])(
  'recovers from damaged data: %s',
  (raw) => {
    localStorage.setItem(SHOP_KEY, raw)
    expect(loadShop()).toEqual({ state: empty, recovered: true })
  },
)

test('drops books that are no longer in the catalogue', () => {
  saveShop({ ...state, cart: [...state.cart, { bookId: 'da-xoa', quantity: 1 }], favorites: ['da-xoa', 'so-do'] })
  expect(loadShop().state).toMatchObject({ cart: state.cart, favorites: ['so-do'] })
})

test('opens what was saved before there were favorites', () => {
  const saved = { ...state, parked: { guest: { cart: [], favorites: [], orders: [], account: null } } }
  localStorage.setItem(SHOP_KEY, JSON.stringify(saved, (key, value) => (key === 'favorites' ? undefined : value)))
  expect(localStorage.getItem(SHOP_KEY)).not.toContain('favorites')
  expect(loadShop()).toEqual({ state: saved, recovered: false })
})

test('keeps working in memory when the browser refuses to store', () => {
  refuseWrites = true
  expect(saveShop(state)).toBe(false)
  expect(loadShop().state).toEqual(state)
})

test('reset removes only BookWorld data', () => {
  localStorage.setItem('khac', 'giữ')
  saveShop(state)
  resetShop()
  expect(loadShop().state.cart).toEqual([])
  expect(localStorage.getItem('khac')).toBe('giữ')
})

test('reports changes made by another tab', () => {
  const target = new EventTarget()
  vi.stubGlobal('window', target)
  const callback = vi.fn()
  const stop = onShopChangedElsewhere(callback)
  target.dispatchEvent(Object.assign(new Event('storage'), { key: SHOP_KEY }))
  target.dispatchEvent(Object.assign(new Event('storage'), { key: 'khac' }))
  stop()
  target.dispatchEvent(Object.assign(new Event('storage'), { key: SHOP_KEY }))
  expect(callback).toHaveBeenCalledTimes(1)
})

test('keeps the cart, stock and orders saved by release 1', () => {
  const recipient = { name: 'An', phone: '0900000000', address: 'Hà Nội', note: '' }
  const order = { id: 'BW-1', createdAt: '2026-12-28T00:00:00.000Z', lines: [], recipient, code: '', subtotal: 1, memberDiscount: 0, codeDiscount: 0, total: 1 }
  localStorage.setItem(OLD_SHOP_KEY, JSON.stringify({ cart: state.cart, sold: state.sold, orders: [order] }))
  const loaded = loadShop()
  expect(loaded).toMatchObject({ recovered: false, state: { cart: state.cart, sold: state.sold, accountId: null } })
  expect(loaded.state.orders[0]).toEqual({ ...order, tier: null, pointsUsed: 0, pointsDiscount: 0, pointsEarned: 0 })
  localStorage.setItem(OLD_SHOP_KEY, '{"cart":[],"sold":{}}')
  expect(loadShop().recovered).toBe(true)
})

test('accounts survive saving', () => {
  const withAccount = switchAccount(state, 'minh', new Date()).state
  saveShop(withAccount)
  expect(loadShop()).toEqual({ state: withAccount, recovered: false })
})
