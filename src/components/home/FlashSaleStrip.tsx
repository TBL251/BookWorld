import { Link } from 'react-router-dom'
import type { Flash } from '../../types'
import { FlashDeals } from '../book/FlashDeals'
import { Countdown } from '../ui/Countdown'

export function FlashSaleStrip({ flash }: { flash: Flash }) {
  return (
    // Not the yellow of the accents: two covers have it too and would melt into it.
    <section data-tone="indigo" data-theme="dark" className="tone py-[clamp(4rem,9vw,7rem)]">
      <div className="container-page">
        <h2 className="text-section font-extrabold tracking-[-0.03em]">
          Flash sale <em className="serif">{flash.title}</em>
        </h2>
        <Countdown flash={flash} className="mt-3 mb-8 text-lg" />
        <FlashDeals flash={flash} limit={4} headingLevel="h3" />
        <Link to="/flash-sale" className="button mt-10">
          <span className="bw-fold">Xem cả {flash.items.length} cuốn</span>
        </Link>
      </div>
    </section>
  )
}
