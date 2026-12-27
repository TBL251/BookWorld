import { createContext, useContext } from 'react'
import type { OrderRequest, OrderResult } from '../services/orders'
import type { ShopState } from '../types'

export interface Shop {
  state: ShopState
  setQuantity: (bookId: string, quantity: number) => void
  submitOrder: (request: OrderRequest) => Promise<OrderResult>
  reset: () => void
  isCartOpen: boolean
  setCartOpen: (open: boolean) => void
  /** Problem with saved data, shown until dismissed. */
  notice: string
  setNotice: (notice: string) => void
}

export const ShopContext = createContext<Shop | null>(null)

export function useShop() {
  const shop = useContext(ShopContext)
  if (!shop) throw new Error('useShop must be used inside ShopProvider')
  return shop
}
