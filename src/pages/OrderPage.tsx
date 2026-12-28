import { Link, useParams } from 'react-router-dom'
import { PriceSummary } from '../components/shop/PriceSummary'
import { useShop } from '../context/shop'
import { findTier } from '../data/membership'
import { isRemote } from '../lib/supabase'
import { findOrder } from '../services/orders'
import { formatNumber } from '../services/pricing'
import { NotFoundPage } from './NotFoundPage'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeStyle: 'short' })

export function OrderPage() {
  const { id } = useParams()
  const { state, status } = useShop()
  const order = findOrder(state, id)
  if (!order) return status === 'loading' ? <p className="container-page py-20">Đang tải đơn…</p> : <NotFoundPage />

  const { recipient } = order

  return (
    <section className="container-page max-w-3xl pt-10 pb-24">
      <title>{`Đơn ${order.id} | BookWorld`}</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Đã ghi nhận đơn minh họa
      </h1>
      <p className="mt-4 text-lg">
        Mã đơn <strong>{order.id}</strong>, {dateFormatter.format(new Date(order.createdAt))}. Đơn sẽ không được giao và
        bạn không phải trả tiền.
      </p>
      <div className="mt-10">
        <PriceSummary lines={order.lines} price={order} code={order.code} />
        {order.tier && (
          <p className="mt-4">
            Mua với gói {findTier(order.tier).name}, nhận {formatNumber(order.pointsEarned)} điểm.
          </p>
        )}
      </div>
      <h2 className="mt-12 text-2xl font-extrabold tracking-tight">Người nhận</h2>
      <address className="mt-2 not-italic">
        {recipient.name}
        <br />
        {recipient.phone}
        <br />
        {recipient.address}
        {recipient.note && (
          <>
            <br />
            Ghi chú: {recipient.note}
          </>
        )}
      </address>
      <p className="mt-6 text-sm text-muted">
        {!isRemote
          ? 'Đơn chỉ lưu trên trình duyệt này. Giữ địa chỉ trang nếu bạn muốn xem lại.'
          : state.account
            ? 'Đơn nằm trong tài khoản của bạn, xem lại được ở mọi máy.'
            : 'Bạn đặt với tư cách khách: chỉ trình duyệt này xem lại được, và đơn không chuyển vào tài khoản khi bạn đăng nhập.'}
      </p>
      <Link to="/store" className="text-link mt-4">
        Tiếp tục xem sách
      </Link>
    </section>
  )
}
