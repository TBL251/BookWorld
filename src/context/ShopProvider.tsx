import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { findDemoAccount } from '../data/membership'
import { changeTier, expireMembership, saveProfile, setFavorite, switchAccount } from '../services/accounts'
import { placeOrder, setQuantity } from '../services/orders'
import { normalizeCode } from '../services/pricing'
import { demoVouchers } from '../services/vouchers'
import { loadShop, onShopChangedElsewhere, resetShop, saveShop } from '../services/storage'
import type { ShopState } from '../types'
import { ShopContext, type Shop } from './shop'

/** The stored state, with a paid tier ended if its time has passed. */
const readShop = () => {
  const { state, recovered } = loadShop()
  return { state: expireMembership(state, new Date()), recovered }
}

/** Everything stays in this browser, with demo accounts. */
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
    const chooseAccount = (id: string | null) => {
      const { state: next, reduced } = switchAccount(readShop().state, id, new Date())
      setNotice(reduced ? 'Giỏ của bạn đã gộp vào tài khoản. Một số sách giảm số lượng vì không còn đủ hàng.' : '')
      save(next)
    }
    // Every change starts from the stored state, which another tab may have updated.
    return {
      setQuantity: (bookId, quantity) => save(setQuantity(readShop().state, bookId, quantity)),
      setFavorite: (bookId, on) => save(setFavorite(readShop().state, bookId, on)),
      submitOrder: async (request) => {
        const result = placeOrder(readShop().state, request)
        if (result.ok) save(result.state)
        else setState(readShop().state)
        return result
      },
      checkPromo: async (code) => {
        const promo = demoVouchers(readShop().state).find((item) => item.code === normalizeCode(code))
        if (!promo) return { ok: false, error: 'Không có mã này. Kiểm tra lại chính tả.' }
        return promo.refusal ? { ok: false, error: promo.refusal } : { ok: true, promo }
      },
      cancelOrder: async () => false,
      payDemo: async () => false,
      refresh: async () => true,
      setOrderEmails: async () => false,
      chooseAccount,
      signOut: async () => {
        chooseAccount(null)
        return true
      },
      deleteAccount: async () => false,
      buyTier: async (tier, paymentId) => {
        const next = changeTier(readShop().state, tier, new Date(), paymentId)
        save(next)
        if (next.account?.history.some((change) => change.paymentId === paymentId)) return true
        setNotice('Gói của bạn đã đổi ở tab khác nên chưa mua được gói này. Xem lại giá rồi xác nhận.')
        return false
      },
      leaveTier: async () => {
        save(changeTier(readShop().state, 'free', new Date()))
        return true
      },
      saveProfile: async (profile) => {
        save(saveProfile(readShop().state, profile))
        return true
      },
      reset: () => {
        resetShop()
        setState(readShop().state)
        setNotice('')
      },
    } satisfies Partial<Shop>
  }, [])

  const shop = useMemo(
    () => ({
      state,
      ...actions,
      status: 'ready' as const,
      accountName: findDemoAccount(state.accountId)?.name ?? null,
      email: null,
      isCartOpen,
      setCartOpen,
      notice,
      setNotice,
    }),
    [state, actions, isCartOpen, notice],
  )

  return <ShopContext value={shop}>{children}</ShopContext>
}
