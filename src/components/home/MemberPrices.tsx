import { Link } from 'react-router-dom'
import { useTiers } from '../../hooks/useStorefront'
import { isRemote } from '../../lib/supabase'
import { RevealTitle } from '../ui/RevealTitle'

export function MemberPrices() {
  return (
    <section data-tone="highlight" className="tone py-[clamp(6rem,14vw,12rem)] pointer-coarse:py-[clamp(4rem,14vw,12rem)]">
      <div className="container-page grid gap-x-16 gap-y-10 lg:grid-cols-2 lg:items-end">
        <div>
          <RevealTitle className="text-section font-extrabold tracking-[-0.03em] text-balance">
            Đọc nhiều <em className="serif">thì trả ít hơn</em>
          </RevealTitle>
          <p className="mt-4 max-w-[29.7em] text-lg">
            {isRemote ? 'Tạo tài khoản' : 'Chọn một tài khoản demo'}, đổi gói và xem giá trong giỏ thay đổi ngay. Không thu tiền.
          </p>
          <Link to="/membership" className="button mt-8">
            <span className="bw-fold">Xem các gói thành viên</span>
          </Link>
        </div>
        <dl className="border-t-2 border-current">
          {useTiers()
            .filter((tier) => tier.percent > 0)
            .map((tier) => (
              <div key={tier.id} className="flex items-baseline justify-between border-b-2 border-current py-3">
                <dt className="text-2xl font-bold">{tier.name}</dt>
                <dd className="text-mood font-extrabold tracking-[-0.03em] tabular-nums">−{tier.percent}%</dd>
              </div>
            ))}
        </dl>
      </div>
    </section>
  )
}
