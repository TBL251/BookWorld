import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { useSmoothScroll } from '../../hooks/useSmoothScroll'
import { DemoBanner } from './DemoBanner'
import { Navbar } from './Navbar'

export function RootLayout() {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)

  useSmoothScroll()

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    document.querySelector('h1')?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <a
        href="#noi-dung"
        className="fixed top-2 left-2 z-50 -translate-y-20 bg-highlight px-4 py-3 font-bold focus:translate-y-0"
      >
        Tới nội dung chính
      </a>
      <header className="sticky top-0 z-40">
        <DemoBanner />
        <Navbar />
      </header>
      <main id="noi-dung" tabIndex={-1} className="outline-none">
        <Outlet />
      </main>
      {/* After Outlet, so pages have created their pinned sections before the position is restored. */}
      <ScrollRestoration />
    </>
  )
}
