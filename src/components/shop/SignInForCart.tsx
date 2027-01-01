import { useShop } from '../../context/shop'
import { useRequireAccount } from '../../hooks/useRequireAccount'
import { isRemote } from '../../lib/supabase'

/** Stands where the order would be for someone who is not signed in. `reason` completes "Đăng nhập hoặc tạo tài khoản …". */
export function SignInForCart({ reason }: { reason: string }) {
  const { state, status } = useShop()
  const requireAccount = useRequireAccount()
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0)

  if (status === 'loading') return <p>Đang tải giỏ hàng…</p>
  return (
    <>
      <p>{isRemote ? 'Đăng nhập' : 'Chọn một tài khoản'} để đặt hàng.</p>
      {count > 0 && <p className="mt-2">Giỏ của bạn có {count} cuốn, sẽ tự chuyển vào tài khoản.</p>}
      <button type="button" className="button mt-4" onClick={() => requireAccount(reason, () => {})}>
        <span className="bw-fold">{isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}</span>
      </button>
    </>
  )
}
