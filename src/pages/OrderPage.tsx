import { Link, useParams } from 'react-router-dom'
import { PriceSummary } from '../components/shop/PriceSummary'
import { useShop } from '../context/shop'
import { NotFoundPage } from './NotFoundPage'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeStyle: 'short' })

export function OrderPage() {
  const { id } = useParams()
  const order = useShop().state.orders.find((item) => item.id === id)
  if (!order) return <NotFoundPage />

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
        Đơn chỉ lưu trên trình duyệt này. Giữ địa chỉ trang nếu bạn muốn xem lại.
      </p>
      <Link to="/store" className="text-link mt-4">
        Tiếp tục xem sách
      </Link>
    </section>
  )
}
