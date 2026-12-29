import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { PretendTransfer } from '../components/order/PretendTransfer'
import { useShop } from '../context/shop'
import { findTier, tiers } from '../data/membership'
import { useRequireAccount } from '../hooks/useRequireAccount'
import { useVouchers } from '../hooks/useVouchers'
import { formatDate } from '../services/accounts'
import { formatPrice } from '../services/pricing'
import { daysLeft, newPaymentId, quote, tierGains, type Tier } from '../services/tiers'

export function TierPaymentPage() {
  const [params] = useSearchParams()
  const tier = tiers.find(({ id }) => id === params.get('goi'))
  return tier && tier.price > 0 ? <Payment key={tier.id} tier={tier} /> : <Navigate to="/membership" replace />
}

function Payment({ tier }: { tier: Tier }) {
  const { state, status, buyTier } = useShop()
  const requireAccount = useRequireAccount()
  const navigate = useNavigate()
  // One id for the whole visit, so that sending the payment again never pays twice.
  const [paymentId] = useState(newPaymentId)
  const [now] = useState(() => new Date())
  const { vouchers } = useVouchers()

  useEffect(() => {
    requireAccount(`để mua gói ${tier.name}`, () => {}, { replace: true })
  }, [requireAccount, tier.name])

  const { account } = state
  const current = account && findTier(account.tier)
  const renewing = current?.id === tier.id
  const offer = quote(account, tier, now)
  const gains = current && !renewing ? tierGains(tier, current) : []
  const rank = (id: string) => tiers.findIndex((item) => item.id === id)
  // Paying does not bring these back sooner, so it is said before.
  const waiting = (vouchers ?? []).filter(({ minTier, refusal }) => refusal && minTier !== 'free' && current && rank(minTier) <= rank(current.id))

  return (
    <section className="container-page pt-10 pb-24">
      <title>{`Thanh toán gói ${tier.name} | BookWorld`}</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        {renewing ? 'Gia hạn' : 'Thanh toán'} gói {tier.name}
      </h1>
      {!account ? (
        <p className="mt-4">{status === 'error' ? 'Chưa tải được tài khoản của bạn. Kiểm tra mạng rồi tải lại trang.' : 'Đang tải tài khoản…'}</p>
      ) : !offer ? (
        <p className="mt-4 text-lg">
          {renewing
            ? `Gói đã được gia hạn tối đa, dùng tới ${formatDate(account.expiresAt!)}.`
            : `Gói ${current!.name} của bạn có nhiều quyền lợi hơn và còn tới ${formatDate(account.expiresAt!)}. Gói ${tier.name} mua được sau ngày đó.`}
        </p>
      ) : (
        <div className="max-w-3xl">
          <p className="mt-4 text-lg">
            {renewing ? 'Cộng thêm 30 ngày, dùng tới' : 'Bắt đầu ngay, dùng tới'} <strong>{formatDate(offer.endsAt)}</strong>.
          </p>
          {offer.credit > 0 ? (
            <p className="mt-6 border-l-8 border-highlight bg-white p-4 font-medium">
              {offer.price > 0
                ? `Gói ${tier.name} ${formatPrice(tier.price)}, trừ ${formatPrice(offer.credit)} chưa dùng của gói ${current!.name}, còn ${formatPrice(offer.price)}.`
                : `Gói ${current!.name} còn ${formatPrice(offer.credit)} chưa dùng, đủ cho gói ${tier.name} ${formatPrice(tier.price)}. Phần dư đã đổi thành thêm ngày.`}
            </p>
          ) : (
            !renewing &&
            daysLeft(account, now) > 0 && (
              <p className="mt-6 border-l-8 border-highlight bg-white p-4 font-medium">
                Gói {current!.name} còn {daysLeft(account, now)} ngày sẽ kết thúc ngay.
              </p>
            )
          )}
          {gains.length > 0 && (
            <>
              <h2 className="mt-8 text-2xl font-extrabold tracking-tight">So với gói {current!.name}, bạn có thêm</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-lg">
                {gains.map(({ id, text }) => (
                  <li key={id}>{text}</li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-6">Mỗi mã voucher của gói dùng lại được sau 30 ngày kể từ lần dùng trước.</p>
          {waiting.length > 0 && (
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {waiting.map(({ code, refusal }) => (
                <li key={code}>{refusal}</li>
              ))}
            </ul>
          )}
          <PretendTransfer
            id={paymentId}
            amount={offer.price}
            onPay={async () => {
              // The page of this payment is replaced, so going back does not offer to pay it again.
              if (await buyTier(tier.id, paymentId)) navigate('/membership', { replace: true, state: { paid: tier.id } })
            }}
          />
        </div>
      )}
      <Link to="/membership" className="text-link mt-6">
        Xem lại bốn gói
      </Link>
    </section>
  )
}
