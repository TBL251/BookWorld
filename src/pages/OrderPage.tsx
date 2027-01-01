import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PriceSummary } from '../components/shop/PriceSummary'
import { OrderProgress } from '../components/order/OrderProgress'
import { PretendTransfer } from '../components/order/PretendTransfer'
import { Dialog } from '../components/ui/Dialog'
import { useShop } from '../context/shop'
import { findTier } from '../data/membership'
import { useRequireAccount } from '../hooks/useRequireAccount'
import { isRemote } from '../lib/supabase'
import { buyAgain, findOrder } from '../services/orders'
import { isWaitingForTransfer, paymentNames } from '../services/orderStatus'
import { formatNumber } from '../services/pricing'
import { NotFoundPage } from './NotFoundPage'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

const headings = {
  pending: 'Đã ghi nhận đơn minh họa',
  confirmed: 'Đơn đang được đóng gói',
  shipping: 'Đơn đang trên đường',
  delivered: 'Đơn đã giao',
  cancelled: 'Đơn đã hủy',
} as const

export function OrderPage() {
  const { id } = useParams()
  const { state, status, refresh, cancelOrder, payDemo, setQuantity, setCartOpen } = useShop()
  const requireAccount = useRequireAccount()
  const [asking, setAsking] = useState(false)
  const [missing, setMissing] = useState('')
  const order = findOrder(state, id)
  // The links in the emails are often opened where nobody is signed in.
  const isGuest = isRemote && !order && !state.account
  useEffect(() => {
    if (isGuest) requireAccount('để xem đơn', () => {}, { replace: true })
  }, [isGuest, requireAccount])

  if (!order) {
    if (!isRemote) return <NotFoundPage />
    if (status === 'error') return <NoOrder title="Chưa tải được đơn này" text="Kiểm tra mạng rồi thử lại." onRetry={() => void refresh()} />
    if (status === 'loading' || isGuest) return <p className="container-page py-20">Đang tải đơn…</p>
    return <NoOrder title="Đơn này không nằm trong tài khoản của bạn" text="Kiểm tra lại mã đơn, hoặc đăng nhập bằng tài khoản đã đặt." />
  }

  const { recipient } = order
  const addAgain = () => {
    const books = buyAgain(state, order.lines)
    const fits = books.filter(({ added }) => added > 0)
    for (const { bookId, quantity } of fits) setQuantity(bookId, quantity)
    const problems = books.filter(({ problem }) => problem).map(({ title, problem }) => `${title} (${problem})`)
    setMissing(problems.length > 0 ? `${fits.length > 0 ? 'Đã thêm vào giỏ, trừ' : 'Không thêm được'} ${problems.join(', ')}.` : '')
    // The cart would cover what is said here.
    if (problems.length === 0) setCartOpen(true)
  }

  return (
    <section className="container-page max-w-3xl pt-10 pb-24">
      <title>{`Đơn ${order.id} | BookWorld`}</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        {headings[order.status ?? 'pending']}
      </h1>
      <p className="mt-4 text-lg">
        Mã đơn <strong>{order.id}</strong>, {dateFormatter.format(new Date(order.createdAt))}.{' '}
        {order.status
          ? 'Mọi bước dưới đây là mô phỏng: không giao hàng, không thu tiền.'
          : 'Đơn sẽ không được giao và bạn không phải trả tiền.'}
      </p>
      {isWaitingForTransfer(order) && <PretendTransfer id={order.id} amount={order.total} onPay={() => payDemo(order.id)} />}
      {order.status && <OrderProgress order={order} status={order.status} />}
      <div className="mt-10">
        <PriceSummary lines={order.lines} price={order} code={order.code} />
        {order.tier && order.status !== 'cancelled' && (
          <p className="mt-4">
            Mua với gói {findTier(order.tier).name}, nhận {formatNumber(order.pointsEarned)} điểm
            {order.status && order.status !== 'delivered' && ' khi đơn giao thành công'}.
          </p>
        )}
        {order.paymentStatus && (
          <p className="mt-4">
            {order.paymentMethod === 'qr' ? 'Chuyển khoản QR' : 'Trả khi nhận hàng'}: <strong>{paymentNames[order.paymentStatus]}</strong> (mô phỏng)
          </p>
        )}
      </div>
      <h2 className="mt-12 text-2xl font-extrabold tracking-tight">Người nhận</h2>
      <address className="mt-2 break-words not-italic">
        {recipient.name}
        <br />
        {recipient.phone}
        <br />
        {[recipient.address, recipient.ward, recipient.province].filter(Boolean).join(', ')}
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
      <div className="mt-4 flex flex-wrap gap-x-8">
        <Link to="/store" className="text-link">
          Tiếp tục xem sách
        </Link>
        {(order.status === 'delivered' || order.status === 'cancelled') && (
          <button type="button" className="text-link" onClick={addAgain}>
            Mua lại
          </button>
        )}
        {order.status === 'pending' && (
          <button type="button" className="text-link text-error" onClick={() => setAsking(true)}>
            Hủy đơn
          </button>
        )}
      </div>
      <p role="status" className="font-medium">
        {missing}
      </p>
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy="cancel-title" className="modal">
        <div className="p-6">
          <h2 id="cancel-title" className="text-2xl font-extrabold tracking-tight">
            Hủy đơn {order.id}?
          </h2>
          <p className="mt-3">
            Sách trở lại kho{order.pointsUsed > 0 && `, ${formatNumber(order.pointsUsed)} điểm đã dùng trở lại tài khoản`}. Đơn đã hủy không mở lại được.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className="button"
              onClick={() => {
                setAsking(false)
                void cancelOrder(order.id)
              }}
            >
              <span className="bw-fold">Hủy đơn này</span>
            </button>
            <button type="button" className="text-link" onClick={() => setAsking(false)}>
              Giữ đơn
            </button>
          </div>
        </div>
      </Dialog>
    </section>
  )
}

function NoOrder({ title, text, onRetry }: { title: string; text: string; onRetry?: () => void }) {
  return (
    <section className="container-page py-20">
      <title>{`${title} | BookWorld`}</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-tight">
        {title}
      </h1>
      <p className="mt-4 text-muted">{text}</p>
      {onRetry ? (
        <button type="button" className="text-link mt-6" onClick={onRetry}>
          Thử lại
        </button>
      ) : (
        <Link to="/account" className="text-link mt-6">
          Xem tài khoản
        </Link>
      )}
    </section>
  )
}
