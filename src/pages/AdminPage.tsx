import { useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { AdminBooks } from '../components/admin/AdminBooks'
import { AdminClubs } from '../components/admin/AdminClubs'
import { AdminCode } from '../components/admin/AdminCode'
import { AdminFlashSales } from '../components/admin/AdminFlashSales'
import { AdminOrders } from '../components/admin/AdminOrders'
import { AdminOverview } from '../components/admin/AdminOverview'
import { AdminPromos } from '../components/admin/AdminPromos'
import { AdminReviews } from '../components/admin/AdminReviews'
import { useShop } from '../context/shop'
import { useCentred } from '../hooks/useCentred'
import { isRemote } from '../lib/supabase'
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
  const { state, status, email } = useShop()
  const [params] = useSearchParams()
  const { search } = useLocation()
  const { id, Panel } = tabs.find((tab) => tab.id === params.get('tab')) ?? tabs[0]

  return (
    <section className="container-page pt-10 pb-24">
      <title>Quản trị | BookWorld</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Quản trị
      </h1>
      {state.isAdmin ? (
        <>
          <Tabs current={id} />
          <Panel />
        </>
      ) : status === 'loading' ? (
        <p className="mt-4">Đang tải…</p>
      ) : email ? (
        <AdminCode key={email} email={email} />
      ) : (
        <>
          <p className="mt-4 max-w-[40.6em] text-lg">
            {isRemote
              ? 'Trang này chỉ dành cho người quản trị. Đăng nhập trước, rồi lấy mã qua email để mở.'
              : 'Trang quản trị chỉ có ở bản online, dùng Supabase.'}
          </p>
          <Link
            to={isRemote ? '/account' : '/'}
            className="text-link mt-2"
            onClick={() => isRemote && rememberPlace('/admin' + search, 'để mở trang quản trị')}
          >
            {isRemote ? 'Tới trang tài khoản' : 'Về trang chủ'}
          </Link>
        </>
      )}
    </section>
  )
}

/** On a narrow screen one line to swipe, which shows the part that is open. */
function Tabs({ current }: { current: string }) {
  const [, setParams] = useSearchParams()
  const ref = useRef<HTMLElement>(null)
  useCentred(ref, current)

  return (
    <nav
      ref={ref}
      aria-label="Các phần quản trị"
      className="relative mt-6 flex gap-x-8 gap-y-1 border-b-2 border-ink pb-2 text-xl font-bold max-md:overflow-x-auto max-md:overscroll-x-contain max-md:whitespace-nowrap md:flex-wrap"
    >
      {tabs.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'page' : undefined}
          className="min-h-11 shrink-0 hover:underline"
          onClick={() => setParams({ tab: id }, { preventScrollReset: true })}
        >
          <span className={`px-1 ${id === current ? 'highlight-mark' : ''}`}>{name}</span>
        </button>
      ))}
    </nav>
  )
}
