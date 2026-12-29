import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useShop } from '../../context/shop'
import { isRemote } from '../../lib/supabase'
import { Dialog } from '../ui/Dialog'

export function Footer() {
  const { state, reset } = useShop()
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)

  return (
    <footer data-tone="ink" data-theme="dark" className="tone">
      <div className="container-page py-[clamp(4rem,10vw,8rem)]">
        <p className="text-section font-extrabold tracking-[-0.03em]">
          Đọc chậm một trang.{' '}
          <span className="block font-accent font-medium tracking-[-0.01em] italic in-data-[theme=dark]:text-highlight">Nhớ lâu một đời.</span>
        </p>
        <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-2">
          <Link to="/" className="text-link">
            Trang chủ
          </Link>
          <Link to="/store" className="text-link">
            Cửa hàng
          </Link>
          <Link to="/favorites" className="text-link">
            Yêu thích
          </Link>
          <Link to="/vouchers" className="text-link">
            Voucher
          </Link>
          <Link to="/flash-sale" className="text-link">
            Flash sale
          </Link>
          <Link to="/assistant" className="text-link">
            Trợ lý tìm sách
          </Link>
          <Link to="/ebook" className="text-link">
            Ebook
          </Link>
          <Link to="/tracker" className="text-link">
            Sổ đọc
          </Link>
          <Link to="/club" className="text-link">
            Câu lạc bộ
          </Link>
          <Link to="/membership" className="text-link">
            Thành viên
          </Link>
          <Link to="/account" className="text-link">
            Tài khoản
          </Link>
          <Link to="/privacy" className="text-link">
            Quyền riêng tư
          </Link>
          {state.isAdmin && (
            <Link to="/admin" className="text-link">
              Quản trị
            </Link>
          )}
          {!isRemote && (
            <button type="button" className="text-link" onClick={() => setConfirming(true)}>
              Đặt lại dữ liệu demo
            </button>
          )}
          <span role="status">{done && 'Đã đặt lại dữ liệu demo.'}</span>
        </div>
        <p className="mt-8 max-w-[40.6em] text-sm text-(--secondary)">
          Website minh họa. Không bán hàng thật, không giao hàng, không thu tiền. {' '}
          {isRemote
            ? 'Tài khoản, giỏ hàng, sách yêu thích và đơn được lưu trên Supabase; bạn xóa được trong trang Tài khoản.'
            : 'Giỏ hàng, sách yêu thích và đơn chỉ lưu trên trình duyệt của bạn.'}
        </p>
      </div>

      <Dialog open={confirming} onClose={() => setConfirming(false)} labelledBy="reset-title" className="modal">
        <div data-theme="light" className="p-6">
          <h2 id="reset-title" className="text-2xl font-extrabold tracking-tight">
            Đặt lại dữ liệu demo?
          </h2>
          <p className="mt-3">Giỏ hàng, sách yêu thích, mọi đơn, điểm và gói của các tài khoản demo trên trình duyệt này sẽ mất. Tồn kho trở về ban đầu.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className="button"
              onClick={() => {
                reset()
                setDone(true)
                setConfirming(false)
              }}
            >
              <span className="bw-fold">Đặt lại dữ liệu</span>
            </button>
            <button type="button" className="text-link" onClick={() => setConfirming(false)}>
              Giữ nguyên
            </button>
          </div>
        </div>
      </Dialog>
    </footer>
  )
}
