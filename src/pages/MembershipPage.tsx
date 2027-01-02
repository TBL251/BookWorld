import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { TierAdvice } from '../components/account/TierAdvice'
import { TierTable } from '../components/account/TierTable'
import { Dialog } from '../components/ui/Dialog'
import { useShop } from '../context/shop'
import { findTier, tierRank, type TierId } from '../data/membership'
import { useTiers } from '../hooks/useStorefront'
import { useTierAdvice } from '../hooks/useTierAdvice'
import { useVouchers } from '../hooks/useVouchers'
import { isRemote } from '../lib/supabase'
import { formatDate } from '../services/accounts'
import { worth, type Saving } from '../services/advice'
import { themeOf } from '../services/covers'
import { countInWords, formatNumber, formatPrice } from '../services/pricing'
import { quote, tierGains } from '../services/tiers'
import { tierVouchers, voucherInWords } from '../services/vouchers'
import './MembershipPage.css'
import './MembershipPage.phone.css'

const hundreds = (value: number) => Math.round(value / 100) * 100

function savingInWords(saving: Saving) {
  if (worth(saving) <= 0) return 'Chưa lợi bằng gói Free'
  const points = `${formatNumber(Math.round(saving.points / 10) * 10)} điểm`
  return saving.money > 0
    ? `Tiết kiệm khoảng ${formatPrice(hundreds(saving.money))} mỗi tháng, thêm ${points}`
    : `Trả hơn khoảng ${formatPrice(hundreds(-saving.money))} mỗi tháng, bù lại thêm ${points}`
}

export function MembershipPage() {
  const { state, leaveTier } = useShop()
  const { account } = state
  const [leaving, setLeaving] = useState(false)
  const [left, setLeft] = useState(false)
  const [now] = useState(() => new Date())
  const choice = useTierAdvice(now)
  const { advice } = choice
  const { vouchers } = useVouchers()
  const tiers = useTiers()
  const currentRank = account ? tierRank(account.tier) : -1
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
      <meta name="description" content={`So sánh ${countInWords(tiers.length).toLowerCase()} gói thành viên minh họa: voucher mỗi 30 ngày, mức giảm giá sách, miễn phí giao, điểm thưởng và ebook.`} />
      <div className="container-page">
        <h1 tabIndex={-1} className="text-display">
          {countInWords(tiers.length)} gói <em className="serif">thành viên</em>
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

      <TierAdvice {...choice} />

      {/* Shown by MembershipPage.phone.css only. */}
      <nav aria-label="Tới từng gói" className="tier-steps hidden">
        {tiers.map(({ id, name, price, buys, background, foreground }, index) => (
          <a key={id} href={`#goi-${id}`} data-theme={themeOf(background, foreground)} style={{ background, color: foreground, '--up': index } as React.CSSProperties}>
            <strong>{name}</strong>
            <strong>{formatPrice(price)}</strong>
            <span>{account?.tier === id ? 'Đang dùng' : advice?.best === id ? 'Hợp nhất' : buys}</span>
          </a>
        ))}
      </nav>

      <ul className="tiers">
        {tiers.map((tier, index) => {
          const isCurrent = account?.tier === tier.id
          const below = index > 0 ? tiers[index - 1] : undefined
          const offer = quote(account, tier, now)
          const saving = advice?.savings[tier.id]
          // Without a choice Gold is what we suggest, to whoever has less. Nobody counted what most people buy.
          const mark = advice ? advice.best === tier.id && 'Hợp với bạn nhất' : tier.id === 'gold' && currentRank < tierRank(tier.id) && 'BookWorld gợi ý'
          return (
            <li
              key={tier.id}
              id={`goi-${tier.id}`}
              data-theme={themeOf(tier.background, tier.foreground)}
              className="tier"
              style={{ background: tier.background, color: tier.foreground, '--up': index } as React.CSSProperties}
            >
              <p className="tier-mark">{[isCurrent && 'Gói của bạn', mark].filter(Boolean).map((text) => <span key={String(text)}>{text}</span>)}</p>
              <h2 className="text-4xl font-extrabold tracking-tight">{tier.name}</h2>
              <p className="sm:min-h-[3lh]">{tier.audience}</p>
              <p className="tier-price">
                {formatPrice(tier.price)}
                {tier.price > 0 && <span className="text-base font-medium tracking-normal whitespace-nowrap"> / 30 ngày</span>}
              </p>
              <p className="text-sm font-bold sm:min-h-[3lh]">{saving && tier.price > 0 && savingInWords(saving)}</p>
              <div className="flex min-h-14 items-center">
                {tier.price > 0 ? (
                  offer ? (
                    <Link to={`/membership/pay?goi=${tier.id}`} className="button w-full text-center">
                      <span className="bw-fold">
                        {isCurrent
                          ? 'Gia hạn 30 ngày'
                          : currentRank > 0
                            ? `Lên ${tier.name}, ${offer.price > 0 ? `trả ${formatPrice(offer.price)}` : 'không trả thêm'}`
                            : `Mua ${tier.name}, ${formatPrice(offer.price)}`}
                      </span>
                    </Link>
                  ) : (
                    <p>{isCurrent ? 'Đã gia hạn tối đa' : `Mua được khi gói ${findTier(account!.tier).name} hết hạn, ${formatDate(account!.expiresAt!)}.`}</p>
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
              {/* Room for the codes, which the server tells. */}
              <div className="tier-voucher">
                {tierVouchers(vouchers ?? [], tier.id, now)
                  .filter(({ minTier }) => minTier === tier.id)
                  .map((voucher) => (
                    <p key={voucher.code}>
                      {index > 1 ? 'Thêm voucher' : 'Voucher'} <strong>{voucherInWords(voucher)}</strong>, dùng lại sau 30 ngày
                    </p>
                  ))}
              </div>
              <p className="font-bold">{below ? `Mọi thứ của ${below.name}, thêm:` : 'Có sẵn khi tạo tài khoản:'}</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                {tierGains(tier, below).map(({ id, text }) => (
                  <li key={id}>{text}</li>
                ))}
              </ul>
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
          <h2 id="lich-su" className="mt-16 scroll-mt-20 text-2xl font-extrabold tracking-tight">Lịch sử gói</h2>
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
