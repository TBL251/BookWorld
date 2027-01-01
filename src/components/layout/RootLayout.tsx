import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { useHeaderTheme } from '../../hooks/useHeaderTheme'
import { useSmoothScroll } from '../../hooks/useSmoothScroll'
import { CartDrawer } from '../shop/CartDrawer'
import { Footer } from './Footer'
import { Navbar } from './Navbar'

export function RootLayout() {
  const { pathname, hash, key } = useLocation()
  const previousPath = useRef(pathname)
  const headerRef = useRef<HTMLElement>(null)
  const theme = useHeaderTheme(headerRef)
  const { notice, setNotice, setCartOpen } = useShop()

  useSmoothScroll()

  useEffect(() => {
    // The magnifier in the bar, pressed on the store itself as well.
    const field = hash === '#tim' && document.getElementById('tim')
    if (field) field.focus()
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    setCartOpen(false)
    if (!field) document.querySelector('h1')?.focus({ preventScroll: true })
  }, [pathname, hash, key, setCartOpen])

  return (
    <>
      <a
        href="#noi-dung"
        className="fixed top-2 left-2 z-50 -translate-y-20 bg-highlight px-4 py-3 font-bold focus:translate-y-0"
      >
        Tới nội dung chính
      </a>
      <header
        ref={headerRef}
        data-theme={theme}
        className={`site-header sticky top-0 z-40 transition-colors duration-200 ${theme === 'dark' ? 'bg-ink text-paper' : 'bg-paper'}`}
      >
        <Navbar />
        {notice && (
          <div role="alert" className="flex items-center justify-center gap-4 bg-highlight px-5 py-2 text-ink">
            {notice}
            <button type="button" className="min-h-11 font-bold underline" onClick={() => setNotice('')}>
              Đã hiểu
            </button>
          </div>
        )}
      </header>
      {/* As high as the window, so that the footer is not pushed down in plain sight when a page has loaded. */}
      <main id="noi-dung" tabIndex={-1} className="min-h-[calc(100svh-var(--header-height))] outline-none">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      {/* After Outlet, so pages have created their pinned sections before the position is restored. */}
      {/* Every full page load has the key "default", so tell those apart by path. */}
      <ScrollRestoration getKey={({ key, pathname }) => (key === 'default' ? pathname : key)} />
    </>
  )
}
