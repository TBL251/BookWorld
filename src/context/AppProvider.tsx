import type { ReactNode } from 'react'
import { isRemote } from '../lib/supabase'
import { RemoteShopProvider } from './RemoteShopProvider'
import { ShopProvider } from './ShopProvider'

export function AppProvider({ children }: { children: ReactNode }) {
  return isRemote ? <RemoteShopProvider>{children}</RemoteShopProvider> : <ShopProvider>{children}</ShopProvider>
}
