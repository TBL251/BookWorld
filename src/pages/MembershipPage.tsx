import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Dialog } from '../components/ui/Dialog'
import { useShop } from '../context/shop'
import { ebooks } from '../data/ebooks'
import { findTier, tiers, type TierId } from '../data/membership'
import { isRemote } from '../lib/supabase'
import { formatDate, periodEnd } from '../services/accounts'
import { formatPrice } from '../services/pricing'
import { canRead } from '../services/reading'
import './MembershipPage.css'

export function MembershipPage() {
  const { state, changeTier } = useShop()
  const { account } = state
  const [choice, setChoice] = useState<{ tier: TierId; endsAt: string | null } | null>(null)
  const [status, setStatus] = useState('')
  const chosen = choice && findTier(choice.tier)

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
              {account.expiresAt && `, hết hạn ${formatDate(account.expiresAt)}`}. Đổi gói ở đây là mô phỏng, không thu tiền.
            </>
          ) : (
            <>
              <Link to="/account" className="font-bold underline underline-offset-4">
                {isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}
              </Link>{' '}
              để thử đổi gói. Không thu tiền.
            </>
          )}
        </p>
        <p role="status" className="min-h-7 font-bold">
          {status}
        </p>
      </div>

      <ul className="tiers">
        {tiers.map((tier) => {
          const isCurrent = account?.tier === tier.id
          return (
            <li key={tier.id} data-theme={tier.id === 'platinum' ? 'dark' : 'light'} className={`tier tier-${tier.id}`}>
              <h2 className="text-4xl font-extrabold tracking-tight">{tier.name}</h2>
              <p>
                <strong className="text-xl">{formatPrice(tier.price)}</strong>
                {tier.price > 0 && ' / 30 ngày'}
              </p>
              <p className="tier-percent">{tier.percent > 0 ? `−${tier.percent}%` : 'Giá gốc'}</p>
              <ul className="space-y-1 text-lg">
                <li>{tier.percent > 0 ? `Giảm ${tier.percent}% giá sách` : 'Mua theo giá niêm yết'}</li>
                <li>{tier.pointRate} điểm cho mỗi 10.000đ</li>
                <li>
                  Đọc trọn {ebooks.filter((ebook) => canRead(tier.id, ebook)).length} trong {ebooks.length} ebook
                </li>
                <li>{tier.questions === null ? 'Hỏi trợ lý không giới hạn' : `${tier.questions} lượt hỏi trợ lý mỗi ngày`}</li>
              </ul>
              {isCurrent ? (
                <p className="mt-6 flex min-h-14 items-center text-lg font-bold">Gói hiện tại</p>
              ) : (
                account && (
                  <button
                    type="button"
                    className="button mt-6 w-full"
                    onClick={() => setChoice({ tier: tier.id, endsAt: periodEnd(tier.id, new Date()) })}
                  >
                    <span className="bw-fold">Chọn {tier.name}</span>
                  </button>
                )
              )}
            </li>
          )
        })}
      </ul>

      {account && (
        <div className="container-page">
          <h2 className="mt-16 text-2xl font-extrabold tracking-tight">Lịch sử gói</h2>
          <ul className="mt-3 max-w-2xl divide-y divide-ink/15">
            {account.history.map((change) => (
              <li key={`${change.at}-${change.tier}`} className="flex flex-wrap justify-between gap-x-6 py-3">
                <span>
                  {change.expired ? 'Hết hạn, về gói Free' : `Bắt đầu gói ${findTier(change.tier).name}`}
                  <span className="text-muted"> ngày {formatDate(change.at)}</span>
                </span>
                <span className="tabular-nums">{formatPrice(change.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog open={choice !== null} onClose={() => setChoice(null)} labelledBy="tier-title" className="modal">
        {chosen && (
          <div className="p-6">
            <h2 id="tier-title" className="text-2xl font-extrabold tracking-tight">
              Đổi sang gói {chosen.name}?
            </h2>
            <p className="mt-3">
              {choice.endsAt
                ? `Gói bắt đầu ngay và hết hạn ${formatDate(choice.endsAt)}. Giá minh họa ${formatPrice(chosen.price)}, bạn không phải trả tiền.`
                : 'Gói Free có hiệu lực ngay. Bạn mất mức giảm giá và các ebook của gói hiện tại; dấu trang vẫn được giữ.'}
            </p>
            {account?.expiresAt && (
              <p className="mt-3">
                Gói {findTier(account.tier).name} kết thúc ngay, không bù trừ những ngày còn lại.
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                className="button"
                onClick={async () => {
                  setChoice(null)
                  setStatus((await changeTier(chosen.id)) ? `Đã đổi sang gói ${chosen.name}.` : '')
                }}
              >
                <span className="bw-fold">Đổi sang {chosen.name}</span>
              </button>
              <button type="button" className="text-link" onClick={() => setChoice(null)}>
                Giữ gói hiện tại
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  )
}
