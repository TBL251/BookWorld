import { ArrowRight } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useMiddleLine } from '../../hooks/useNear'
import { useTiers } from '../../hooks/useStorefront'
import { isRemote } from '../../lib/supabase'
import { formatPrice } from '../../services/pricing'
import { RevealTitle } from '../ui/RevealTitle'
import './MemberPrices.css'
import './MemberPrices.phone.css'

export function MemberPrices() {
  const listRef = useRef<HTMLUListElement>(null)
  const cheaper = useTiers().filter((tier) => tier.percent > 0)
  useMiddleLine(listRef, '.member-price', cheaper.map(({ id }) => id).join())

  return (
    <section data-tone="highlight" className="tone py-[clamp(6rem,14vw,12rem)] pointer-coarse:py-[clamp(4rem,14vw,12rem)]">
      <div className="container-page grid gap-x-16 gap-y-10 lg:grid-cols-2 lg:items-start">
        {/* Stays in sight while a long list goes past. */}
        <div className="lg:sticky lg:top-[calc(var(--header-height)+2rem)]">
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
        <ul ref={listRef} className="member-prices min-w-0 border-t-2 border-current">
          {cheaper.map((tier) => (
            <li key={tier.id} className="border-b-2 border-current">
              <Link to={`/membership#goi-${tier.id}`} className="member-price">
                <span className="member-price-name">{tier.name}</span>{' '}
                <span className="member-price-terms">
                  {formatPrice(tier.price)} / 30 ngày <ArrowRight aria-hidden="true" className="inline size-5" />
                </span>{' '}
                <span className="member-price-percent">−{tier.percent}%</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
