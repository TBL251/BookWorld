import { useShop } from '../../context/shop'
import { useRequireAccount } from '../../hooks/useRequireAccount'
import { isRemote } from '../../lib/supabase'

/** Stands where the cart would be for someone who is not signed in. `reason` completes "Đăng nhập hoặc tạo tài khoản …". */
export function SignInForCart({ reason, onLeave }: { reason: string; onLeave?: () => void }) {
  const { state, status } = useShop()
  const requireAccount = useRequireAccount()
  // Filled before the cart needed an account. It moves into the account at sign-in.
  const left = state.cart.reduce((sum, item) => sum + item.quantity, 0)

  if (status === 'loading') return <p>Đang tải giỏ hàng…</p>
  return (
    <>
      <p>{isRemote ? 'Đăng nhập' : 'Chọn một tài khoản'} để thêm sách vào giỏ và đặt hàng.</p>
      {left > 0 && <p className="mt-2">Giỏ cũ trên trình duyệt này còn {left} cuốn, sẽ tự chuyển vào tài khoản của bạn.</p>}
      <button
        type="button"
        className="button mt-4"
        onClick={() => {
          onLeave?.()
          requireAccount(reason, () => {})
        }}
      >
        <span className="bw-fold">{isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}</span>
      </button>
    </>
  )
}
