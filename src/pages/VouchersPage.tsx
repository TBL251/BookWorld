import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TierBadge } from '../components/ui/TierBadge'
import { useShop } from '../context/shop'
import { findTier } from '../data/membership'
import { useBriefly } from '../hooks/useBriefly'
import { useRequireAccount } from '../hooks/useRequireAccount'
import { useVouchers } from '../hooks/useVouchers'
import { isRemote } from '../lib/supabase'
import { voucherAmount, voucherTerms } from '../services/vouchers'
import type { Voucher } from '../types'

export function VouchersPage() {
  const { vouchers, failed } = useVouchers()

  return (
    <section className="container-page pt-10 pb-24">
      <title>Voucher | BookWorld</title>
      <meta name="description" content="Mã giảm giá cho mọi người và voucher riêng của từng gói thành viên." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Voucher
      </h1>
      <p className="mt-4 max-w-[40.6em] text-lg">Mỗi đơn dùng một mã. Voucher bạn dùng được cũng hiện sẵn ở bước đặt hàng.</p>
      {vouchers === null ? (
        <p className="mt-8">{failed ? 'Chưa tải được voucher. Kiểm tra mạng rồi tải lại trang.' : 'Đang tải voucher…'}</p>
      ) : vouchers.length === 0 ? (
        <p className="mt-8">Hiện chưa có voucher nào.</p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {vouchers.map((voucher) => (
            <VoucherCard key={voucher.code} voucher={voucher} />
          ))}
        </ul>
      )}
    </section>
  )
}

function VoucherCard({ voucher }: { voucher: Voucher }) {
  const { account } = useShop().state
  const requireAccount = useRequireAccount()
  const { code, title, minTier, left, refusal } = voucher
  const [copied, showCopied] = useBriefly<true>(2000)
  const [refused, setRefused] = useState(false)
  const copy = () =>
    navigator.clipboard.writeText(code).then(
      () => {
        showCopied(true)
        setRefused(false)
      },
      () => setRefused(true),
    )
  const needsTier = findTier(account?.tier ?? 'free').price < findTier(minTier).price

  return (
    <li className="flex flex-col border-2 border-ink bg-white p-6">
      <p className={`text-5xl font-extrabold tracking-[-0.03em] tabular-nums ${refusal ? 'text-muted' : ''}`}>−{voucherAmount(voucher)}</p>
      <h2 className="mt-3 flex flex-wrap items-center gap-x-3 text-xl font-bold">
        {title || code} {minTier !== 'free' && <TierBadge tier={minTier} />}
      </h2>
      <p className="mt-1">
        Mã <strong className="highlight-mark px-1">{code}</strong>
      </p>
      <ul className="mt-3 mb-5 list-disc space-y-0.5 pl-5">
        {voucherTerms(voucher).map((term) => (
          <li key={term} className="first-letter:uppercase">
            {term}
          </li>
        ))}
        {left !== null && <li>Còn {left} lượt</li>}
      </ul>
      <div className="mt-auto">
        {/* The terms above name the tier already. */}
        {refusal && !needsTier && <p className="font-medium">{refusal}</p>}
        {needsTier ? (
          <Link to="/membership" className="text-link">
            Xem gói {findTier(minTier).name}
          </Link>
        ) : refusal ? null : !account ? (
          <button type="button" className="text-link" onClick={() => requireAccount('để dùng voucher', () => {})}>
            {isRemote ? 'Đăng nhập' : 'Chọn tài khoản'} để dùng
          </button>
        ) : (
          <button type="button" className="text-link" aria-label={`${copied ? 'Đã chép' : 'Chép'} mã ${code}`} onClick={() => void copy()}>
            {copied ? 'Đã chép' : 'Chép mã'}
          </button>
        )}
        <p role="status" className={refused ? 'font-medium' : 'sr-only'}>
          {refused ? `Trình duyệt không cho chép. Gõ mã ${code} khi đặt hàng.` : copied && `Đã chép mã ${code}. Dán vào ô Mã giảm giá khi đặt hàng.`}
        </p>
      </div>
    </li>
  )
}
