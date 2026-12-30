import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import { RootLayout } from './components/layout/RootLayout'
import { AppProvider } from './context/AppProvider'
import { ErrorPage } from './pages/ErrorPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'

// A new release removes the old page files, so a tab opened before it must reload once. Not more often than every ten
// minutes: on a bad network a file can take long to fail, and the page would reload for ever.
const RELOADED_AT = 'bookworld:reloaded-at'
let leftAt = 0
window.addEventListener('beforeunload', () => {
  leftAt = Date.now()
})
window.addEventListener('vite:preloadError', () => {
  // Firefox stops the downloads of a page that is being left; a reload would then cancel the leaving.
  if (Date.now() - leftAt < 10_000) return
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < 600_000) return
  sessionStorage.setItem(RELOADED_AT, String(Date.now()))
  window.location.reload()
})

// Choosing two filters quickly cuts the first picture transition short. The router leaves that promise unhandled.
window.addEventListener('unhandledrejection', (event) => {
  const { name, message } = (event.reason ?? {}) as Partial<Error>
  if (name === 'AbortError' && /transition/i.test(message ?? '')) event.preventDefault()
})

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    hydrateFallbackElement: <></>,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/store', lazy: async () => ({ Component: (await import('./pages/StorePage')).StorePage }) },
      { path: '/store/:slug', lazy: async () => ({ Component: (await import('./pages/BookDetailPage')).BookDetailPage }) },
      { path: '/favorites', lazy: async () => ({ Component: (await import('./pages/FavoritesPage')).FavoritesPage }) },
      { path: '/vouchers', lazy: async () => ({ Component: (await import('./pages/VouchersPage')).VouchersPage }) },
      { path: '/flash-sale', lazy: async () => ({ Component: (await import('./pages/FlashSalePage')).FlashSalePage }) },
      { path: '/checkout', lazy: async () => ({ Component: (await import('./pages/CheckoutPage')).CheckoutPage }) },
      { path: '/order/:id', lazy: async () => ({ Component: (await import('./pages/OrderPage')).OrderPage }) },
      { path: '/account', lazy: async () => ({ Component: (await import('./pages/AccountPage')).AccountPage }) },
      { path: '/membership/pay', lazy: async () => ({ Component: (await import('./pages/TierPaymentPage')).TierPaymentPage }) },
      { path: '/membership', lazy: async () => ({ Component: (await import('./pages/MembershipPage')).MembershipPage }) },
      { path: '/ebook', lazy: async () => ({ Component: (await import('./pages/EbooksPage')).EbooksPage }) },
      { path: '/ebook/:slug', lazy: async () => ({ Component: (await import('./pages/ReaderPage')).ReaderPage }) },
      { path: '/tracker', lazy: async () => ({ Component: (await import('./pages/TrackerPage')).TrackerPage }) },
      { path: '/privacy', lazy: async () => ({ Component: (await import('./pages/PrivacyPage')).PrivacyPage }) },
      { path: '/assistant', lazy: async () => ({ Component: (await import('./pages/AssistantPage')).AssistantPage }) },
      { path: '/club', lazy: async () => ({ Component: (await import('./pages/ClubPage')).ClubPage }) },
      { path: '/admin', lazy: async () => ({ Component: (await import('./pages/AdminPage')).AdminPage }) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  </StrictMode>,
)
