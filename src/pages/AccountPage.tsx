import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RecipientFields } from '../components/shop/RecipientFields'
import { readRecipient } from '../components/shop/readRecipient'
import { useShop } from '../context/shop'
import { demoAccounts, findDemoAccount, findTier } from '../data/membership'
import { formatDate } from '../services/accounts'
import type { RecipientErrors } from '../services/orders'
import { formatNumber, formatPrice } from '../services/pricing'
import type { Account, Order } from '../types'

export function AccountPage() {
  const { state, chooseAccount } = useShop()
  const { account, accountId, orders } = state

  return (
    <section className="container-page pt-10 pb-24">
      <title>Tài khoản | BookWorld</title>
      <meta name="description" content="Chọn tài khoản demo, xem gói, điểm và các đơn minh họa." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        {account ? `Chào ${findDemoAccount(accountId)!.name}` : 'Chọn tài khoản demo'}
      </h1>
      {account ? (
        <AccountDetails key={accountId} account={account} orders={orders} />
      ) : (
        <p className="mt-4 max-w-[60ch] text-lg">
          Đây là các tài khoản mẫu, không cần đăng ký hay mật khẩu. Giỏ hàng hiện tại sẽ chuyển vào tài khoản bạn chọn.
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
    </section>
  )
}

function AccountDetails({ account, orders }: { account: Account; orders: Order[] }) {
  const { saveProfile } = useShop()
  const [errors, setErrors] = useState<RecipientErrors>({})
  const [saved, setSaved] = useState(false)

  return (
    <>
      <dl className="mt-8 grid gap-x-16 gap-y-6 border-y-2 border-ink py-6 sm:grid-cols-2">
        <div>
          <dt className="text-muted">Gói thành viên</dt>
          <dd>
            <span className="text-3xl font-extrabold tracking-tight">{findTier(account.tier).name}</span>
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

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-2">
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
                  <span className="font-medium tabular-nums">{formatPrice(order.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form
          noValidate
          onChange={() => setSaved(false)}
          onSubmit={(event) => {
            event.preventDefault()
            const { recipient, errors: found, valid } = readRecipient(event.currentTarget)
            setErrors(found)
            if (valid) saveProfile({ name: recipient.name, phone: recipient.phone, address: recipient.address })
            setSaved(valid)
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
