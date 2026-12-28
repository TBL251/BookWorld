import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { findDemoAccount } from '../../data/membership'
import { Dialog } from '../ui/Dialog'

export function Navbar() {
  const { state, setCartOpen } = useShop()
  const [isMenuOpen, setMenuOpen] = useState(false)
  const accountName = findDemoAccount(state.accountId)?.name
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0)
  const links = [
    { to: '/store', label: 'Cửa hàng' },
    { to: '/ebook', label: 'Ebook' },
    { to: '/membership', label: 'Thành viên' },
    { to: '/account', label: accountName ? `Tài khoản ${accountName}` : 'Tài khoản' },
  ]

  return (
    <nav aria-label="Chính">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex min-h-11 items-center gap-2 text-xl font-extrabold tracking-tight max-[439px]:text-lg">
          <img src="/branding/bookworld-logo.svg" alt="" width="30" height="32" className="max-[439px]:w-6" />
          BookWorld
        </Link>
        <div className="flex items-center gap-4 font-medium md:gap-8">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className="flex min-h-11 items-center underline-offset-[0.4em] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-[3px] max-md:hidden"
            >
              {label}
            </NavLink>
          ))}
          <button type="button" className="flex min-h-11 items-center gap-2" onClick={() => setCartOpen(true)}>
            <span>
              Giỏ<span className="max-[439px]:sr-only"> hàng</span>
            </span>
            <span className="grid h-6 min-w-6 place-items-center bg-highlight px-1.5 text-sm font-bold text-ink tabular-nums">
              {count}
              <span className="sr-only"> cuốn</span>
            </span>
          </button>
          <button
            type="button"
            className="-mr-2 grid size-11 place-items-center md:hidden"
            aria-label="Mở menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu aria-hidden="true" />
          </button>
        </div>
      </div>

      <Dialog open={isMenuOpen} onClose={() => setMenuOpen(false)} labelledBy="menu-title" className="drawer">
        <div data-theme="light" className="px-5 pt-4">
          <div className="flex items-center justify-between">
            <h2 id="menu-title" className="text-2xl font-extrabold tracking-tight">
              Menu
            </h2>
            <button type="button" aria-label="Đóng menu" className="grid size-11 place-items-center" onClick={() => setMenuOpen(false)}>
              <X aria-hidden="true" />
            </button>
          </div>
          <ul className="mt-4 border-t-2 border-ink">
            {links.map(({ to, label }) => (
              <li key={to} className="border-b-2 border-ink">
                <NavLink
                  to={to}
                  className="block py-4 text-3xl font-extrabold tracking-tight aria-[current=page]:underline"
                  onClick={() => setMenuOpen(false)}
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    </nav>
  )
}
