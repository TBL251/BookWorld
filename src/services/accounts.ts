import { findDemoAccount, findTier, type TierId } from '../data/membership'
import type { Account, Owned, ShopState } from '../types'
import { quantityInCart, setQuantity } from './orders'
import { quote } from './tiers'

const GUEST = 'guest'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' })
export const formatDate = (iso: string) => dateFormatter.format(new Date(iso))

/** Returns the same state when nothing has expired. */
export function expireMembership(state: ShopState, now: Date): ShopState {
  const { account } = state
  if (!account?.expiresAt || now.toISOString() < account.expiresAt) return state
  return {
    ...state,
    account: {
      ...account,
      tier: 'free',
      startedAt: account.expiresAt,
      expiresAt: null,
      history: [{ tier: 'free', at: account.expiresAt, price: 0, expired: true }, ...account.history],
    },
  }
}

/**
 * Paying for the same tier again adds a period. A higher one starts at once, less what is left of the old one.
 * Nothing changes for a tier that cannot be bought, and a payment counts once. The database has the same rules.
 */
export function changeTier(state: ShopState, tier: TierId, now: Date, paymentId?: string): ShopState {
  const { account } = state
  if (!account || (paymentId && account.history.some((change) => change.paymentId === paymentId))) return state
  const at = now.toISOString()
  const next = tier === 'free' ? { price: 0, endsAt: null } : quote(account, findTier(tier), now)
  if (!next) return state
  return {
    ...state,
    account: {
      ...account,
      tier,
      startedAt: account.tier === tier && account.expiresAt !== null ? account.startedAt : at,
      expiresAt: next.endsAt,
      history: [{ tier, at, price: next.price, ...(paymentId && { paymentId }) }, ...account.history],
    },
  }
}

export const saveProfile = (state: ShopState, profile: Account['profile']): ShopState =>
  state.account ? { ...state, account: { ...state.account, profile } } : state

/** The newest comes first, as on the server. */
export const setFavorite = (state: ShopState, bookId: string, on: boolean): ShopState =>
  state.favorites.includes(bookId) === on
    ? state
    : { ...state, favorites: on ? [bookId, ...state.favorites] : state.favorites.filter((id) => id !== bookId) }

/**
 * Makes another account active, or the guest when `id` is null.
 * A guest cart moves into the account; `reduced` tells that stock did not allow all of it.
 */
export function switchAccount(state: ShopState, id: string | null, now: Date): { state: ShopState; reduced: boolean } {
  const demo = findDemoAccount(id)
  if (id === state.accountId || (id !== null && !demo)) return { state, reduced: false }

  const { cart, favorites, orders, account, accountId, sold } = state
  const fromGuest = accountId === null
  const parked: Record<string, Owned> = {
    ...state.parked,
    [accountId ?? GUEST]: { cart: fromGuest ? [] : cart, favorites, orders, account },
  }
  const next = parked[id ?? GUEST] ?? { cart: [], favorites: [], orders: [], account: demo?.create(now) ?? null }
  delete parked[id ?? GUEST]

  let result = expireMembership({ ...next, sold, parked, accountId: id }, now)
  let reduced = false
  if (fromGuest) {
    for (const item of cart) {
      const wanted = quantityInCart(result, item.bookId) + item.quantity
      result = setQuantity(result, item.bookId, wanted)
      if (quantityInCart(result, item.bookId) < wanted) reduced = true
    }
  }
  return { state: result, reduced }
}
