import { Link } from 'react-router-dom'
import { tiers } from '../../data/membership'
import { isRemote } from '../../lib/supabase'

export function MemberPrices() {
  return (
    <section className="bg-highlight py-[clamp(4rem,10vw,9rem)]">
      <div className="container-page grid gap-x-16 gap-y-10 lg:grid-cols-2 lg:items-end">
        <div>
          <h2 className="text-section font-extrabold tracking-[-0.03em] text-balance">Đọc nhiều thì trả ít hơn</h2>
          <p className="mt-4 max-w-[44ch] text-lg">
            {isRemote ? 'Tạo tài khoản' : 'Chọn một tài khoản demo'}, đổi gói và xem giá trong giỏ thay đổi ngay. Không thu tiền.
          </p>
          <Link to="/membership" className="button mt-8">
            <span className="bw-fold">Xem các gói thành viên</span>
          </Link>
        </div>
        <dl className="border-t-2 border-ink">
          {tiers
            .filter((tier) => tier.percent > 0)
            .map((tier) => (
              <div key={tier.id} className="flex items-baseline justify-between border-b-2 border-ink py-3">
                <dt className="text-2xl font-bold">{tier.name}</dt>
                <dd className="text-section font-extrabold tracking-[-0.03em] tabular-nums">−{tier.percent}%</dd>
              </div>
            ))}
        </dl>
      </div>
    </section>
  )
}
