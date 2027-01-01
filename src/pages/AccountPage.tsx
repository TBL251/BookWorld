import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthForms } from '../components/account/AuthForms'
import { RecipientFields } from '../components/shop/RecipientFields'
import { readRecipient } from '../components/shop/readRecipient'
import { Dialog } from '../components/ui/Dialog'
import { TierBadge } from '../components/ui/TierBadge'
import { useShop } from '../context/shop'
import { demoAccounts, findTier } from '../data/membership'
import { isRemote } from '../lib/supabase'
import { formatDate } from '../services/accounts'
import type { RecipientErrors } from '../services/orders'
import { statusNames } from '../services/orderStatus'
import { formatNumber, formatPrice } from '../services/pricing'
import { peekPlace, takePlace } from '../services/returnTo'
import type { Account, Order } from '../types'

export function AccountPage() {
  return isRemote ? <RealAccountPage /> : <DemoAccountPage />
}

function PageShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="container-page pt-10 pb-24">
      <title>Tài khoản | BookWorld</title>
      <meta name="description" content="Tài khoản, gói thành viên, điểm và các đơn minh họa." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em] break-words">
        {title}
      </h1>
      {children}
    </section>
  )
}

/** Leads a visitor who had to sign in first back to where they were. Until then it says what the account is needed for. */
function useReturn(signedIn: boolean) {
  const navigate = useNavigate()
  const [reason] = useState(() => peekPlace()?.reason)
  useEffect(() => {
    const place = signedIn && takePlace()
    if (place) navigate(place.path, { replace: true })
  }, [signedIn, navigate])
  return reason
}

function RealAccountPage() {
  const { state, status, email, accountName, signOut, deleteAccount } = useShop()
  const { account, accountId, orders } = state
  const [recovering, setRecovering] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [leaving, setLeaving] = useState<'saving' | 'asking' | null>(null)
  // Not while a forgotten password is being replaced: the account is there as soon as the code is right.
  const reason = useReturn(status === 'ready' && account !== null && !recovering)

  if (status === 'loading') return <PageShell title="Tài khoản">Đang tải…</PageShell>
  if (!account || recovering) {
    return (
      <PageShell title="Tài khoản">
        {reason && <p className="mt-4 text-lg font-medium">Đăng nhập hoặc tạo tài khoản {reason}.</p>}
        <AuthForms onRecovering={setRecovering} />
      </PageShell>
    )
  }

  const leave = async (anyway: boolean) => {
    setLeaving('saving')
    setLeaving((await signOut(anyway)) ? null : 'asking')
  }

  return (
    <PageShell title={`Chào ${accountName}`}>
      <p className="mt-2 text-muted">{email}</p>
      {state.isAdmin && (
        <Link to="/admin" className="text-link">
          Vào trang quản trị
        </Link>
      )}
      <AccountDetails key={accountId} account={account} orders={orders} />
      <div className="mt-12 flex flex-wrap gap-x-8 border-t-2 border-ink pt-4">
        <button type="button" className="text-link" disabled={leaving === 'saving'} onClick={() => void leave(false)}>
          {leaving === 'saving' ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
        <button type="button" className="text-link text-error" onClick={() => setConfirming(true)}>
          Xóa tài khoản
        </button>
      </div>
      <Dialog open={leaving === 'asking'} onClose={() => setLeaving((now) => (now === 'asking' ? null : now))} labelledBy="leave-title" className="modal">
        <div className="p-6">
          <h2 id="leave-title" className="text-2xl font-extrabold tracking-tight">
            Còn phần chưa lưu
          </h2>
          <p className="mt-3">
            Phần vừa ghi trong sổ đọc hoặc dấu trang chưa lên được máy chủ, có thể vì mất mạng. Đăng xuất bây giờ thì mất phần đó.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="button" className="button" onClick={() => setLeaving(null)}>
              <span className="bw-fold">Ở lại</span>
            </button>
            <button type="button" className="text-link text-error" onClick={() => void leave(true)}>
              Vẫn đăng xuất
            </button>
          </div>
        </div>
      </Dialog>
      <Dialog open={confirming} onClose={() => setConfirming(false)} labelledBy="delete-title" className="modal">
        <div className="p-6">
          <h2 id="delete-title" className="text-2xl font-extrabold tracking-tight">
            Xóa tài khoản này?
          </h2>
          <p className="mt-3">
            Email, thông tin nhận hàng, đơn, điểm, gói, giỏ hàng, sách yêu thích, dấu trang và ghi chú của bạn sẽ bị xóa khỏi máy chủ. Không
            khôi phục được.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className="button"
              onClick={() => {
                setConfirming(false)
                void deleteAccount()
              }}
            >
              <span className="bw-fold">Xóa vĩnh viễn</span>
            </button>
            <button type="button" className="text-link" onClick={() => setConfirming(false)}>
              Giữ tài khoản
            </button>
          </div>
        </div>
      </Dialog>
    </PageShell>
  )
}

function DemoAccountPage() {
  const { state, accountName, chooseAccount } = useShop()
  const { account, accountId, orders } = state
  const reason = useReturn(account !== null)

  return (
    <PageShell title={account ? `Chào ${accountName}` : 'Chọn tài khoản demo'}>
      {!account && reason && <p className="mt-4 text-lg font-medium">Chọn một tài khoản {reason}.</p>}
      {account ? (
        <AccountDetails key={accountId} account={account} orders={orders} />
      ) : (
        <p className="mt-4 max-w-[40.6em] text-lg">
          Đây là các tài khoản mẫu, không cần đăng ký hay mật khẩu. Mỗi tài khoản có giỏ hàng, đơn và điểm riêng.
        </p>
      )}

      {account && <h2 className="mt-16 text-2xl font-extrabold tracking-tight">Đổi tài khoản</h2>}
      <ul className="mt-6 border-t-2 border-ink">
        {demoAccounts
          .filter((demo) => demo.id !== accountId)
          .map((demo) => (
            <li key={demo.id} className="border-b-2 border-ink">
              <button
                type="button"
                className="group flex w-full gap-x-10 gap-y-1 py-5 text-left max-sm:flex-col sm:items-baseline sm:justify-between"
                onClick={() => {
                  chooseAccount(demo.id)
                  window.scrollTo(0, 0)
                  document.querySelector('h1')!.focus({ preventScroll: true })
                }}
              >
                <span className="text-3xl font-extrabold tracking-tight group-hover:underline">{demo.name}</span>
                <span className="text-muted">
                  {state.parked[demo.id] ? 'Tiếp tục với dữ liệu đã lưu' : demo.description}
                </span>
              </button>
            </li>
          ))}
      </ul>
      {account && (
        <button type="button" className="text-link mt-4" onClick={() => chooseAccount(null)}>
          Đăng xuất, về tư cách khách
        </button>
      )}
    </PageShell>
  )
}

function AccountDetails({ account, orders }: { account: Account; orders: Order[] }) {
  const { state, saveProfile, setOrderEmails } = useShop()
  const [errors, setErrors] = useState<RecipientErrors>({})
  const [saved, setSaved] = useState(false)
  /** What was just chosen, until the server has answered. */
  const [emails, setEmails] = useState<boolean | null>(null)

  return (
    <>
      <dl className="mt-8 grid gap-x-16 gap-y-6 border-y-2 border-ink py-6 sm:grid-cols-2">
        <div>
          <dt className="text-muted">Gói thành viên</dt>
          <dd>
            <span className="text-3xl font-extrabold tracking-tight">{account.tier === 'free' ? findTier('free').name : <TierBadge tier={account.tier} />}</span>
            <br />
            {account.expiresAt ? `Hết hạn ${formatDate(account.expiresAt)}` : 'Không có ngày hết hạn'}
            <br />
            <Link to="/membership" className="text-link">
              Xem và đổi gói
            </Link>
          </dd>
        </div>
        <div>
          <dt className="text-muted">Điểm thưởng</dt>
          <dd>
            <span className="text-3xl font-extrabold tracking-tight tabular-nums">{formatNumber(account.points)}</span>
            <br />
            Đổi 100 điểm lấy 1.000đ, tối đa 20% mỗi đơn
          </dd>
        </div>
      </dl>
      <p className="mt-4 flex flex-wrap gap-x-8">
        <Link to="/favorites" className="text-link">
          Sách yêu thích ({state.favorites.length})
        </Link>
        <Link to="/vouchers" className="text-link">
          Voucher
        </Link>
      </p>

      <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Đơn minh họa</h2>
          {orders.length === 0 ? (
            <p className="mt-3">
              Chưa có đơn nào.{' '}
              <Link to="/store" className="font-bold underline underline-offset-4">
                Chọn sách ở cửa hàng
              </Link>
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/15">
              {orders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-baseline justify-between gap-x-6 py-2">
                  <Link to={`/order/${order.id}`} className="text-link">
                    {order.id}
                  </Link>
                  <span className="text-muted">{formatDate(order.createdAt)}</span>
                  {order.status && <span className="font-medium">{statusNames[order.status]}</span>}
                  <span className="font-medium tabular-nums">{formatPrice(order.total)}</span>
                </li>
              ))}
            </ul>
          )}
          {account.orderEmails !== undefined && (
            <label className="mt-4 flex min-h-11 items-center gap-3 font-medium">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-ink"
                checked={emails ?? account.orderEmails}
                onChange={async (event) => {
                  setEmails(event.target.checked)
                  await setOrderEmails(event.target.checked)
                  setEmails(null)
                }}
              />
              Gửi email khi đơn được nhận, bắt đầu giao, đã giao hoặc bị hủy
            </label>
          )}
        </div>

        <form
          noValidate
          onChange={() => setSaved(false)}
          onSubmit={async (event) => {
            event.preventDefault()
            const { recipient, errors: found, valid } = readRecipient(event.currentTarget)
            setErrors(found)
            const { name, phone, address, ward, provinceId } = recipient
            setSaved(valid && (await saveProfile({ name, phone, address, ward, provinceId })))
          }}
        >
          <h2 className="text-2xl font-extrabold tracking-tight">Thông tin nhận hàng</h2>
          <p className="mt-3 text-muted">Điền sẵn khi đặt hàng. Đừng nhập thông tin cá nhân thật.</p>
          <RecipientFields errors={errors} defaults={account.profile} />
          <button type="submit" className="button mt-6">
            <span className="bw-fold">Lưu thông tin</span>
          </button>
          <p role="status" className="mt-2 min-h-6 font-medium">
            {saved && 'Đã lưu.'}
          </p>
        </form>
      </div>
    </>
  )
}
