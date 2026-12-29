import { Heart, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { Dialog } from '../ui/Dialog'
import { TierBadge } from '../ui/TierBadge'

export function Navbar() {
  const { state, accountName, setCartOpen } = useShop()
  const [isMenuOpen, setMenuOpen] = useState(false)
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0)
  const favorites = state.favorites.length
  const links = [
    { to: '/store', label: 'Cửa hàng' },
    { to: '/ebook', label: 'Ebook' },
    { to: '/tracker', label: 'Sổ đọc' },
    { to: '/club', label: 'Câu lạc bộ' },
    { to: '/membership', label: 'Thành viên' },
    { to: '/account', label: accountName ? `Tài khoản ${accountName}` : 'Tài khoản' },
  ]

  return (
    <nav aria-label="Chính">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex min-h-11 shrink-0 items-center gap-2 text-xl font-extrabold tracking-tight max-[439px]:text-lg">
          <img src="/branding/bookworld-logo.svg" alt="" width="30" height="32" className="max-[439px]:w-6" />
          BookWorld
        </Link>
        <div className="flex min-w-0 items-center gap-4 pl-4 font-medium lg:gap-8">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              // Only the account name may be cut when space runs out.
              className={`block py-2.5 underline-offset-[0.4em] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-[3px] max-lg:hidden ${to === '/account' ? 'max-w-56 truncate' : 'shrink-0'}`}
            >
              {label}
            </NavLink>
          ))}
          {/* On narrower screens it is in the menu, on the account page and in the footer. */}
          <NavLink to="/favorites" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 underline-offset-[0.4em] aria-[current=page]:underline aria-[current=page]:decoration-[3px] max-xl:hidden">
            <Heart size={22} fill={favorites > 0 ? 'currentColor' : 'none'} aria-hidden="true" />
            <span className="sr-only">Yêu thích</span>
            {favorites > 0 && (
              <span className="text-sm font-bold tabular-nums">
                {favorites}
                <span className="sr-only"> cuốn</span>
              </span>
            )}
          </NavLink>
          <button type="button" className="flex min-h-11 shrink-0 items-center gap-2" onClick={() => setCartOpen(true)}>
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
            className="-mr-2 grid size-11 place-items-center lg:hidden"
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
            {[links[0], { to: '/favorites', label: 'Yêu thích' }, { to: '/vouchers', label: 'Voucher' }, { to: '/flash-sale', label: 'Flash sale' }, ...links.slice(1)].map(({ to, label }) => (
              <li key={to} className="border-b-2 border-ink">
                <NavLink
                  to={to}
                  className="block py-4 text-3xl font-extrabold tracking-tight aria-[current=page]:underline"
                  onClick={() => setMenuOpen(false)}
                >
                  {label} {to === '/account' && state.account && (
                    <span className="align-middle text-base tracking-normal">
                      <TierBadge tier={state.account.tier} />
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    </nav>
  )
}
