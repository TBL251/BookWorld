import { createContext, useContext } from 'react'
import type { TierId } from '../data/membership'
import type { OrderRequest, OrderResult } from '../services/orders'
import type { Account, ShopState } from '../types'

export interface Shop {
  state: ShopState
  setQuantity: (bookId: string, quantity: number) => void
  submitOrder: (request: OrderRequest) => Promise<OrderResult>
  /** Null returns to the guest. */
  chooseAccount: (id: string | null) => void
  changeTier: (tier: TierId) => void
  saveProfile: (profile: Account['profile']) => void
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
