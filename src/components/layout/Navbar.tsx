import { Link, NavLink } from 'react-router-dom'
import { useShop } from '../../context/shop'

export function Navbar() {
  const { state, setCartOpen } = useShop()
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <nav aria-label="Chính">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex min-h-11 items-center text-xl font-extrabold tracking-tight">
          BookWorld
        </Link>
        <div className="flex items-center gap-5 font-medium sm:gap-8">
          <NavLink
            to="/store"
            className="flex min-h-11 items-center underline-offset-[0.4em] hover:underline aria-[current=page]:underline aria-[current=page]:decoration-[3px]"
          >
            Cửa hàng
          </NavLink>
          <button type="button" className="flex min-h-11 items-center gap-2" onClick={() => setCartOpen(true)}>
            Giỏ hàng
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
