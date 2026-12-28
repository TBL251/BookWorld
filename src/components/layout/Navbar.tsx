import { UserRound } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { findDemoAccount } from '../../data/membership'

const linkClass =
  'flex min-h-11 items-center underline-offset-[0.4em] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-[3px]'

export function Navbar() {
  const { state, setCartOpen } = useShop()
  const accountName = findDemoAccount(state.accountId)?.name
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <nav aria-label="Chính">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex min-h-11 items-center gap-2 text-xl font-extrabold max-[439px]:text-lg tracking-tight">
          <img src="/branding/bookworld-logo.svg" alt="" width="30" height="32" className="max-[439px]:w-6" />
          <span className="max-[374px]:sr-only">BookWorld</span>
        </Link>
        <div className="flex items-center gap-4 font-medium sm:gap-8">
          <NavLink to="/store" className={linkClass}>
            Cửa hàng
          </NavLink>
          <NavLink to="/membership" className={`${linkClass} max-md:hidden`}>
            Thành viên
          </NavLink>
          <NavLink to="/account" className={linkClass}>
            <UserRound size={22} aria-hidden="true" className="md:hidden" />
            <span className="max-md:sr-only">{accountName ? `Tài khoản ${accountName}` : 'Tài khoản'}</span>
          </NavLink>
          <button type="button" className="flex min-h-11 items-center gap-2" onClick={() => setCartOpen(true)}>
            <span>
              Giỏ<span className="max-[439px]:sr-only"> hàng</span>
            </span>
            <span className="grid h-6 min-w-6 place-items-center bg-highlight px-1.5 text-sm font-bold text-ink tabular-nums">
              {count}
              <span className="sr-only"> cuốn</span>
            </span>
          </button>
        </div>
      </div>
    </nav>
  )
}
