import { Heart, Menu, Search, X } from 'lucide-react'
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
    { to: '/account', label: 'Tài khoản' },
  ]
  const more = [
    { to: '/favorites', label: 'Yêu thích' },
    { to: '/vouchers', label: 'Voucher' },
    { to: '/flash-sale', label: 'Flash sale' },
    { to: '/assistant', label: 'Trợ lý tìm sách' },
  ]
  const link = 'py-2.5 underline-offset-[0.4em] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-[3px]'

  return (
    <nav aria-label="Chính">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex min-h-11 shrink-0 items-center gap-2 text-xl font-extrabold tracking-tight max-[439px]:text-lg">
          <img src="/branding/bookworld-logo.svg" alt="" width="30" height="32" className="max-[439px]:w-6" />
          BookWorld
        </Link>
        <div className="flex min-w-0 items-center gap-4 pl-4 font-medium lg:gap-6 xl:gap-7">
          {/* First, so that the others stay where they are when it comes. */}
          {state.flash?.running && (
            <NavLink to="/flash-sale" className={`${link} shrink-0 max-xl:hidden`}>
              Flash sale
            </NavLink>
          )}
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              // Only the account name may be cut when space runs out.
              className={`${link} max-lg:hidden ${to === '/account' ? 'relative max-w-56 truncate' : 'shrink-0'}`}
            >
              {label}
              {to === '/account' && accountName && <span className="max-xl:sr-only"> {accountName}</span>}
            </NavLink>
          ))}
          {/* There is no room for it on the narrowest phones, where the menu leads to the store. */}
          <Link to="/store#tim" aria-label="Tìm sách" className="grid size-11 shrink-0 place-items-center max-[359px]:hidden">
            <Search size={22} aria-hidden="true" />
          </Link>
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
            className="-mr-2 grid size-11 shrink-0 place-items-center"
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
            {[links[0], ...more, ...links.slice(1), ...(state.isAdmin ? [{ to: '/admin', label: 'Quản trị' }] : [])].map(({ to, label }) => (
              <li key={to} className="border-b-2 border-ink">
                <NavLink
                  to={to}
                  className="block py-3 text-2xl font-extrabold tracking-tight aria-[current=page]:underline"
                  onClick={() => setMenuOpen(false)}
                >
                  {label} {to === '/account' && accountName}{' '}
                  {to === '/account' && state.account && (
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
