import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { changeTier, expireMembership, saveProfile, switchAccount } from '../services/accounts'
import { placeOrder, setQuantity } from '../services/orders'
import { loadShop, onShopChangedElsewhere, resetShop, saveShop } from '../services/storage'
import type { ShopState } from '../types'
import { ShopContext, type Shop } from './shop'

/** The stored state, with a paid tier ended if its time has passed. */
const readShop = () => {
  const { state, recovered } = loadShop()
  return { state: expireMembership(state, new Date()), recovered }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readShop)
  const [state, setState] = useState(initial.state)
  const [isCartOpen, setCartOpen] = useState(false)
  const [notice, setNotice] = useState(
    initial.recovered ? 'Dữ liệu demo đã lưu bị hỏng nên giỏ hàng và đơn được đặt lại từ đầu.' : '',
  )

  useEffect(() => onShopChangedElsewhere(() => setState(readShop().state)), [])

  const actions = useMemo(() => {
    const save = (next: ShopState) => {
      setState(next)
      if (!saveShop(next)) setNotice('Trình duyệt không cho lưu dữ liệu. Giỏ hàng sẽ mất khi bạn đóng hoặc tải lại trang.')
    }
    // Every change starts from the stored state, which another tab may have updated.
    return {
      setQuantity: (bookId, quantity) => save(setQuantity(readShop().state, bookId, quantity)),
      submitOrder: async (request) => {
        const result = placeOrder(readShop().state, request)
        if (result.ok) save(result.state)
        else setState(readShop().state)
        return result
      },
      chooseAccount: (id) => {
        const { state: next, reduced } = switchAccount(readShop().state, id, new Date())
        setNotice(reduced ? 'Giỏ của bạn đã gộp vào tài khoản. Một số sách giảm số lượng vì không còn đủ hàng.' : '')
        save(next)
      },
      changeTier: (tier) => save(changeTier(readShop().state, tier, new Date())),
      saveProfile: (profile) => save(saveProfile(readShop().state, profile)),
      reset: () => {
        resetShop()
        setState(readShop().state)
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
