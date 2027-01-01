import { createContext, useContext } from 'react'
import type { TierId } from '../data/membership'
import type { OrderRequest, OrderResult } from '../services/orders'
import type { Account, Promo, ShopState } from '../types'

export type PromoResult = { ok: true; promo: Promo } | { ok: false; error: string }

export interface Shop {
  state: ShopState
  setQuantity: (bookId: string, quantity: number) => void
  setFavorite: (bookId: string, on: boolean) => void
  submitOrder: (request: OrderRequest) => Promise<OrderResult>
  /** Looks a code up. Whether it fits the cart is part of the price. */
  checkPromo: (code: string, subtotal: number) => Promise<PromoResult>
  /** Online orders only. False when it failed; `notice` then says why. */
  cancelOrder: (id: string) => Promise<boolean>
  /** The pretend bank transfer of an online order. */
  payDemo: (id: string) => Promise<boolean>
  /** Loads everything again, for example after an admin changed a book. */
  refresh: () => Promise<boolean>
  /** Whether the state came from the server yet. Always ready with demo accounts. */
  status: 'loading' | 'ready' | 'error'
  accountName: string | null
  /** Of the signed-in person; null for guests and demo accounts. */
  email: string | null
  /** Demo accounts only. Null returns to the guest. */
  chooseAccount: (id: string | null) => void
  /** False when something written on this device could not be saved and would be lost; `anyway` leaves all the same. */
  signOut: (anyway?: boolean) => Promise<boolean>
  /** Real accounts only: removes the account and everything it owns. False when it failed. */
  deleteAccount: () => Promise<boolean>
  /** Records the pretended payment of a tier, at the price of its quote. The same payment id counts once. False when it failed; `notice` then says why. */
  buyTier: (tier: TierId, paymentId: string) => Promise<boolean>
  /** Goes back to the free tier at once. */
  leaveTier: () => Promise<boolean>
  saveProfile: (profile: Account['profile']) => Promise<boolean>
  /** Online accounts only. */
  setOrderEmails: (wanted: boolean) => Promise<boolean>
  /** Demo data only. */
  reset: () => void
  isCartOpen: boolean
  setCartOpen: (open: boolean) => void
  /** Something the customer should know about their data, shown until dismissed. */
  notice: string
  setNotice: (notice: string) => void
}

export const ShopContext = createContext<Shop | null>(null)

export function useShop() {
  const shop = useContext(ShopContext)
  if (!shop) throw new Error('useShop must be used inside ShopProvider')
  return shop
}
