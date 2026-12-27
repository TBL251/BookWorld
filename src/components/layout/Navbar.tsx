import { Link, NavLink } from 'react-router-dom'

export function Navbar() {
  return (
    <nav aria-label="Chính" className="bg-paper">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex min-h-11 items-center text-xl font-extrabold tracking-tight">
          BookWorld
        </Link>
        <NavLink
          to="/store"
          className="flex min-h-11 items-center px-1 font-medium decoration-highlight decoration-[0.5em] underline-offset-[-0.3em] [text-decoration-skip-ink:none] hover:underline aria-[current=page]:underline"
        >
          Cửa hàng
        </NavLink>
      </div>
    </nav>
  )
}
