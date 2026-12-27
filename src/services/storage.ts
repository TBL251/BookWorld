import { findBook } from '../data/books'
import type { ShopState } from '../types'

const PREFIX = 'bookworld:'
export const SHOP_KEY = `${PREFIX}shop:v1`

const emptyState = (): ShopState => ({ cart: [], sold: {}, orders: [] })

/** Holds the state when the browser refuses to store it. */
let unsaved: ShopState | null = null

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0

const isCartItem = (item: unknown) => isRecord(item) && typeof item.bookId === 'string' && isCount(item.quantity)
const isOrder = (order: unknown) =>
  isRecord(order) &&
  typeof order.id === 'string' &&
  Array.isArray(order.lines) &&
  isRecord(order.recipient) &&
  Number.isInteger(order.total)

function parse(raw: string): ShopState | null {
  try {
    const data: unknown = JSON.parse(raw)
    if (
      !isRecord(data) ||
      !Array.isArray(data.cart) ||
      !data.cart.every(isCartItem) ||
      !isRecord(data.sold) ||
      !Object.values(data.sold).every(isCount) ||
      !Array.isArray(data.orders) ||
      !data.orders.every(isOrder)
    ) {
      return null
    }
    const state = data as unknown as ShopState
    // A book can leave the catalogue between two releases.
    return { ...state, cart: state.cart.filter((item) => findBook(item.bookId)) }
  } catch {
    return null
  }
}

export function loadShop(): { state: ShopState; recovered: boolean } {
  if (unsaved) return { state: unsaved, recovered: false }
  try {
    const raw = localStorage.getItem(SHOP_KEY)
    if (raw === null) return { state: emptyState(), recovered: false }
    const state = parse(raw)
    return { state: state ?? emptyState(), recovered: state === null }
  } catch {
    return { state: emptyState(), recovered: false }
  }
}

/** Returns false when the state lives only in this tab's memory. */
export function saveShop(state: ShopState): boolean {
  try {
    localStorage.setItem(SHOP_KEY, JSON.stringify(state))
    unsaved = null
    return true
  } catch {
    unsaved = state
    return false
  }
}

export function resetShop() {
  unsaved = null
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key)
  } catch {
    // Nothing was stored.
  }
}

/** Calls back when another tab changes the shop. */
export function onShopChangedElsewhere(callback: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === SHOP_KEY || event.key === null) callback()
  }
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
