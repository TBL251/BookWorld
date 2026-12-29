import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { TierTable } from '../components/account/TierTable'
import { Dialog } from '../components/ui/Dialog'
import { useShop } from '../context/shop'
import { findTier, tiers, type TierId } from '../data/membership'
import { isRemote } from '../lib/supabase'
import { formatDate } from '../services/accounts'
import { formatPrice } from '../services/pricing'
import { breakEven, quote, tierGains } from '../services/tiers'
import './MembershipPage.css'

export function MembershipPage() {
  const { state, leaveTier } = useShop()
  const { account } = state
  const [leaving, setLeaving] = useState(false)
  const [left, setLeft] = useState(false)
  const [now] = useState(() => new Date())
  // Set by the payment page.
  const paid = (useLocation().state as { paid?: TierId } | null)?.paid
  const status = left
    ? 'Đã về gói Free.'
    : paid &&
      account?.tier === paid &&
      // The price in the history, because the way up costs only the difference.
      `${account.history[0].price > 0 ? `Đã thanh toán ${formatPrice(account.history[0].price)} cho gói ${findTier(paid).name}` : `Đã nâng lên gói ${findTier(paid).name} bằng phần chưa dùng của gói cũ`}, dùng tới ${formatDate(account.expiresAt!)}.`

  return (
    <section className="pt-8 pb-24">
      <title>Thành viên | BookWorld</title>
      <meta name="description" content="So sánh bốn gói thành viên minh họa: mức giảm giá sách, điểm thưởng, ebook và lượt hỏi trợ lý." />
      <div className="container-page">
        <h1 tabIndex={-1} className="text-display">
          Bốn gói <em className="serif">thành viên</em>
        </h1>
        <p className="mt-4 max-w-[40.6em] text-lg">
          {account ? (
            <>
              Bạn đang dùng gói {findTier(account.tier).name}
              {account.expiresAt && `, hết hạn ${formatDate(account.expiresAt)}`}. Thanh toán ở đây là mô phỏng, không thu tiền.
            </>
          ) : (
            <>
              <Link to="/account" className="font-bold underline underline-offset-4">
                {isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}
              </Link>{' '}
              để dùng thử các gói. Thanh toán là mô phỏng, không thu tiền.
            </>
          )}
        </p>
        <p role="status" className="min-h-7 font-bold">
          {status}
        </p>
      </div>

      <ul className="tiers">
        {tiers.map((tier, index) => {
          const isCurrent = account?.tier === tier.id
          const below = index > 0 ? tiers[index - 1] : undefined
          const offer = quote(account, tier, now)
          return (
            <li key={tier.id} data-theme={tier.id === 'platinum' ? 'dark' : 'light'} className={`tier tier-${tier.id}`}>
              <h2 className="text-4xl font-extrabold tracking-tight">{tier.name}</h2>
              <p>
                <strong className="text-xl">{formatPrice(tier.price)}</strong>
                {tier.price > 0 && ' / 30 ngày'}
              </p>
              <p className="tier-percent">
                {tier.percent > 0 ? `−${tier.percent}%` : 'Giá gốc'}
                <span className="block text-base font-medium tracking-normal">{tier.percent > 0 ? 'giá mọi cuốn sách' : 'cho mọi cuốn sách'}</span>
              </p>
              <p className="font-bold">{below ? `Mọi thứ của ${below.name}, thêm:` : 'Có sẵn khi tạo tài khoản:'}</p>
              <ul className="mt-2 mb-6 list-disc space-y-1.5 pl-5">
                {tierGains(tier, below)
                  .filter(({ id }) => id !== 'percent')
                  .map(({ id, text }) => (
                    <li key={id}>{text}</li>
                  ))}
              </ul>
              {tier.percent > 0 && (
                <p className="mb-6 text-sm">
                  Riêng phần giảm giá sách: mua từ {formatPrice(breakEven(tier))} trong 30 ngày là bằng tiền gói.
                </p>
              )}
              <div className="mt-auto">
                {isCurrent && <p className="mb-3 text-lg font-bold">Gói hiện tại</p>}
                {tier.price > 0 ? (
                  offer ? (
                    <Link to={`/membership/pay?goi=${tier.id}`} className="button w-full">
                      <span className="bw-fold">
                        {isCurrent
                          ? 'Gia hạn 30 ngày'
                          : account && account.tier !== 'free'
                            ? `Lên ${tier.name}, ${offer.price > 0 ? `trả ${formatPrice(offer.price)}` : 'không trả thêm'}`
                            : `Mua ${tier.name}, ${formatPrice(offer.price)}`}
                      </span>
                    </Link>
                  ) : (
                    <p className="flex min-h-14 items-center">
                      {isCurrent ? 'Đã gia hạn tối đa' : `Mua được khi gói ${findTier(account!.tier).name} hết hạn, ${formatDate(account!.expiresAt!)}.`}
                    </p>
                  )
                ) : (
                  account &&
                  !isCurrent && (
                    <button type="button" className="button w-full" onClick={() => setLeaving(true)}>
                      <span className="bw-fold">Về gói {tier.name}</span>
                    </button>
                  )
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <div className="container-page">
        <h2 id="compare" className="mt-20 text-section font-extrabold tracking-[-0.03em]">
          So sánh <em className="serif">từng quyền lợi</em>
        </h2>
        <TierTable current={account?.tier} />
      </div>

      {account && (
        <div className="container-page">
          <h2 className="mt-16 text-2xl font-extrabold tracking-tight">Lịch sử gói</h2>
          <ul className="mt-3 max-w-2xl divide-y divide-ink/15">
            {account.history.map((change, index) => (
              <li key={`${change.at}-${change.tier}`} className="flex flex-wrap justify-between gap-x-6 py-3">
                <span>
                  {change.expired
                    ? 'Hết hạn, về gói Free'
                    : `${change.price > 0 && account.history[index + 1]?.tier === change.tier ? 'Gia hạn' : 'Bắt đầu'} gói ${findTier(change.tier).name}`}
                  <span className="text-muted">
                    {' '}
                    ngày {formatDate(change.at)}
                    {change.paymentId && `, mã giao dịch ${change.paymentId}`}
                  </span>
                </span>
                <span className="tabular-nums">{formatPrice(change.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog open={leaving} onClose={() => setLeaving(false)} labelledBy="tier-title" className="modal">
        <div className="p-6">
          <h2 id="tier-title" className="text-2xl font-extrabold tracking-tight">
            Về gói Free?
          </h2>
          <p className="mt-3">Gói Free có hiệu lực ngay. Bạn mất mức giảm giá và các ebook của gói hiện tại; dấu trang vẫn được giữ.</p>
          {account?.expiresAt && (
            <p className="mt-3">Gói {findTier(account.tier).name} kết thúc ngay, không bù trừ những ngày còn lại.</p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className="button"
              onClick={async () => {
                setLeaving(false)
                setLeft(await leaveTier())
              }}
            >
              <span className="bw-fold">Về gói Free</span>
            </button>
            <button type="button" className="text-link" onClick={() => setLeaving(false)}>
              Giữ gói hiện tại
            </button>
          </div>
        </div>
      </Dialog>
    </section>
  )
}
