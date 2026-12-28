import { findDemoAccount, findTier, type TierId } from '../data/membership'
import type { Account, Owned, ShopState } from '../types'
import { quantityInCart, setQuantity } from './orders'

const PERIOD = 30 * 86_400_000
const GUEST = 'guest'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' })
export const formatDate = (iso: string) => dateFormatter.format(new Date(iso))

export const periodEnd = (tier: TierId, now: Date) =>
  tier === 'free' ? null : new Date(now.getTime() + PERIOD).toISOString()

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

/** Starts at once with a full period; nothing is refunded from the old one. */
export function changeTier(state: ShopState, tier: TierId, now: Date): ShopState {
  if (!state.account) return state
  const at = now.toISOString()
  return {
    ...state,
    account: {
      ...state.account,
      tier,
      startedAt: at,
      expiresAt: periodEnd(tier, now),
      history: [{ tier, at, price: findTier(tier).price }, ...state.account.history],
    },
  }
}

export const saveProfile = (state: ShopState, profile: Account['profile']): ShopState =>
  state.account ? { ...state, account: { ...state.account, profile } } : state

/**
 * Makes another account active, or the guest when `id` is null.
 * A guest cart moves into the account; `reduced` tells that stock did not allow all of it.
 */
export function switchAccount(state: ShopState, id: string | null, now: Date): { state: ShopState; reduced: boolean } {
  const demo = findDemoAccount(id)
  if (id === state.accountId || (id !== null && !demo)) return { state, reduced: false }

  const { cart, orders, account, accountId, sold } = state
  const fromGuest = accountId === null
  const parked: Record<string, Owned> = {
    ...state.parked,
    [accountId ?? GUEST]: { cart: fromGuest ? [] : cart, orders, account },
  }
  const next = parked[id ?? GUEST] ?? { cart: [], orders: [], account: demo?.create(now) ?? null }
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
