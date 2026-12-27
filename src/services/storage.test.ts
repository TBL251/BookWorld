import { beforeEach, expect, test, vi } from 'vitest'
import { loadShop, onShopChangedElsewhere, resetShop, saveShop, SHOP_KEY } from './storage'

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

const state = { cart: [{ bookId: 'so-do', quantity: 2 }], sold: { 'chi-pheo': 1 }, orders: [] }

test('saves and loads', () => {
  expect(saveShop(state)).toBe(true)
  expect(loadShop()).toEqual({ state, recovered: false })
})

test.each(['{hỏng', 'null', '{"cart":{}}', '{"cart":[{"bookId":"so-do","quantity":-1}],"sold":{},"orders":[]}'])(
  'recovers from damaged data: %s',
  (raw) => {
    localStorage.setItem(SHOP_KEY, raw)
    expect(loadShop()).toEqual({ state: { cart: [], sold: {}, orders: [] }, recovered: true })
  },
)

test('drops books that are no longer in the catalogue', () => {
  saveShop({ ...state, cart: [...state.cart, { bookId: 'da-xoa', quantity: 1 }] })
  expect(loadShop().state.cart).toEqual(state.cart)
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
