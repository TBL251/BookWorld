import { findBook } from '../data/books'
import { tiers } from '../data/membership'
import { isRemote } from '../lib/supabase'
import type { Owned, ShopState } from '../types'

const PREFIX = 'bookworld:'
export const SHOP_KEY = `${PREFIX}shop:v2`
/** Release 1, without accounts. Kept after conversion so an older release can still read it. */
export const OLD_SHOP_KEY = `${PREFIX}shop:v1`

const emptyState = (): ShopState => ({ cart: [], orders: [], account: null, accountId: null, sold: {}, parked: {} })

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

const isAccount = (account: unknown) =>
  isRecord(account) &&
  Number.isInteger(account.points) &&
  tiers.some((tier) => tier.id === account.tier) &&
  (account.expiresAt === null || typeof account.expiresAt === 'string') &&
  Array.isArray(account.history) &&
  isRecord(account.profile)
const isOwned = (owned: unknown): owned is Owned =>
  isRecord(owned) &&
  Array.isArray(owned.cart) &&
  owned.cart.every(isCartItem) &&
  Array.isArray(owned.orders) &&
  owned.orders.every(isOrder) &&
  (owned.account === null || isAccount(owned.account))

/** Orders from release 1 had no accounts or points. */
const convertOld = (data: Record<string, unknown>) => ({
  ...emptyState(),
  ...data,
  orders: Array.isArray(data.orders)
    ? data.orders.map((order: object) => ({ pointsUsed: 0, pointsDiscount: 0, pointsEarned: 0, tier: null, ...order }))
    : null,
})

function parse(raw: string, old: boolean): ShopState | null {
  try {
    const json: unknown = JSON.parse(raw)
    if (!isRecord(json)) return null
    const data: unknown = old ? convertOld(json) : json
    if (
      !isRecord(data) ||
      !isOwned(data) ||
      !isRecord(data.sold) ||
      !Object.values(data.sold).every(isCount) ||
      !isRecord(data.parked) ||
      !Object.values(data.parked).every(isOwned) ||
      // An account id always comes with its account.
      (data.account === null) !== (data.accountId === null)
    ) {
      return null
    }
    const state = data as unknown as ShopState
    // The server's catalogue is not here yet, so nothing can be called unknown.
    if (isRemote) return state
    // A book can leave the catalogue between two releases.
    const inCatalogue = <T extends Owned>(owned: T): T => ({
      ...owned,
      cart: owned.cart.filter((item) => findBook(item.bookId)),
    })
    return {
      ...inCatalogue(state),
      parked: Object.fromEntries(Object.entries(state.parked).map(([id, owned]) => [id, inCatalogue(owned)])),
    }
  } catch {
    return null
  }
}

export function loadShop(): { state: ShopState; recovered: boolean } {
  if (unsaved) return { state: unsaved, recovered: false }
  try {
    const current = localStorage.getItem(SHOP_KEY)
    const raw = current ?? localStorage.getItem(OLD_SHOP_KEY)
    if (raw === null) return { state: emptyState(), recovered: false }
    const state = parse(raw, current === null)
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
