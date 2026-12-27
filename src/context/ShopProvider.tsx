import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { placeOrder, setQuantity } from '../services/orders'
import { loadShop, onShopChangedElsewhere, resetShop, saveShop } from '../services/storage'
import type { ShopState } from '../types'
import { ShopContext, type Shop } from './shop'

export function ShopProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadShop)
  const [state, setState] = useState(initial.state)
  const [isCartOpen, setCartOpen] = useState(false)
  const [notice, setNotice] = useState(
    initial.recovered ? 'Dữ liệu demo đã lưu bị hỏng nên giỏ hàng và đơn được đặt lại từ đầu.' : '',
  )

  useEffect(() => onShopChangedElsewhere(() => setState(loadShop().state)), [])

  const actions = useMemo(() => {
    const save = (next: ShopState) => {
      setState(next)
      if (!saveShop(next)) setNotice('Trình duyệt không cho lưu dữ liệu. Giỏ hàng sẽ mất khi bạn đóng hoặc tải lại trang.')
    }
    // Every change starts from the stored state, which another tab may have updated.
    return {
      setQuantity: (bookId, quantity) => save(setQuantity(loadShop().state, bookId, quantity)),
      submitOrder: async (request) => {
        const result = placeOrder(loadShop().state, request)
        if (result.ok) save(result.state)
        else setState(loadShop().state)
        return result
      },
      reset: () => {
        resetShop()
        setState(loadShop().state)
        setNotice('')
      },
    } satisfies Partial<Shop>
  }, [])

  const shop = useMemo(
    () => ({ state, ...actions, isCartOpen, setCartOpen, notice, setNotice }),
    [state, actions, isCartOpen, notice],
  )

  return <ShopContext value={shop}>{children}</ShopContext>
}
