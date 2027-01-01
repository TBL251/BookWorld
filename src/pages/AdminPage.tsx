import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { AdminBooks } from '../components/admin/AdminBooks'
import { AdminClubs } from '../components/admin/AdminClubs'
import { AdminFlashSales } from '../components/admin/AdminFlashSales'
import { AdminOrders } from '../components/admin/AdminOrders'
import { AdminOverview } from '../components/admin/AdminOverview'
import { AdminPromos } from '../components/admin/AdminPromos'
import { AdminReviews } from '../components/admin/AdminReviews'
import { useShop } from '../context/shop'
import { isRemote } from '../lib/supabase'
import { isGoogleEnabled } from '../services/auth'
import { rememberPlace } from '../services/returnTo'

const tabs = [
  { id: 'tong-quan', name: 'Tổng quan', Panel: AdminOverview },
  { id: 'don-hang', name: 'Đơn hàng', Panel: AdminOrders },
  { id: 'sach', name: 'Sách và kho', Panel: AdminBooks },
  { id: 'ma', name: 'Mã giảm giá', Panel: AdminPromos },
  { id: 'flash-sale', name: 'Flash sale', Panel: AdminFlashSales },
  { id: 'danh-gia', name: 'Đánh giá', Panel: AdminReviews },
  { id: 'cau-lac-bo', name: 'Câu lạc bộ', Panel: AdminClubs },
]

export function AdminPage() {
  const { state, status } = useShop()
  const [params, setParams] = useSearchParams()
  const { search } = useLocation()
  const [google, setGoogle] = useState(false)
  const { id, Panel } = tabs.find((tab) => tab.id === params.get('tab')) ?? tabs[0]

  const turnedAway = isRemote && !state.isAdmin && status !== 'loading'
  useEffect(() => {
    if (!turnedAway) return
    let current = true
    void isGoogleEnabled().then((enabled) => current && setGoogle(enabled))
    return () => {
      current = false
    }
  }, [turnedAway])

  return (
    <section className="container-page pt-10 pb-24">
      <title>Quản trị | BookWorld</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Quản trị
      </h1>
      {state.isAdmin ? (
        <>
          <nav aria-label="Các phần quản trị" className="mt-6 flex flex-wrap gap-x-8 gap-y-1 border-b-2 border-ink pb-2 text-xl font-bold">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={tab.id === id ? 'page' : undefined}
                className="min-h-11 hover:underline"
                onClick={() => setParams({ tab: tab.id }, { preventScrollReset: true })}
              >
                <span className={`px-1 ${tab.id === id ? 'highlight-mark' : ''}`}>{tab.name}</span>
              </button>
            ))}
          </nav>
          <Panel />
        </>
      ) : status === 'loading' ? (
        <p className="mt-4">Đang tải…</p>
      ) : (
        <>
          <p className="mt-4 max-w-[40.6em] text-lg">
            {isRemote
              ? `Trang này chỉ dành cho người quản trị. Nếu bạn là quản trị viên, hãy đăng nhập lại bằng mã OTP${google ? ' hoặc Google' : ''}.`
              : 'Trang quản trị chỉ có ở bản online, dùng Supabase.'}
          </p>
          <Link
            to={isRemote ? '/account' : '/'}
            className="text-link mt-2"
            // Not for someone signed in: the account page would send them straight back here.
            onClick={() => isRemote && !state.account && rememberPlace('/admin' + search, 'để mở trang quản trị')}
          >
            {isRemote ? 'Tới trang tài khoản' : 'Về trang chủ'}
          </Link>
        </>
      )}
    </section>
  )
}
