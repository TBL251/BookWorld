import { useShop } from '../../context/shop'
import { useVouchers } from '../../hooks/useVouchers'
import { formatPrice } from '../../services/pricing'
import { offersFor, voucherAmount } from '../../services/vouchers'
import type { Promo } from '../../types'

/** The public vouchers for this cart. Nothing is chosen for the customer. */
export function VoucherPicker({ chosen, onChoose }: { chosen: string | undefined; onChoose: (promo: Promo | null) => void }) {
  const { state } = useShop()
  const { vouchers } = useVouchers()
  // Codes can also be typed below, so a list that did not load stops nobody.
  if (!vouchers?.length) return null
  const offers = offersFor(state, vouchers)
  const [usable, others] = [offers.filter(({ reason }) => !reason), offers.filter(({ reason }) => reason)]

  return (
    <div className="mt-8">
      <h3 className="text-xl font-extrabold tracking-tight">Voucher của bạn</h3>
      {usable.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {usable.map(({ voucher, discount }) => {
            const isChosen = voucher.code === chosen
            return (
              <li key={voucher.code}>
                <button
                  type="button"
                  aria-pressed={isChosen}
                  className={`flex min-h-14 w-full items-center justify-between gap-4 border-[1.5px] border-ink px-4 py-2 text-left ${isChosen ? 'bg-highlight' : 'bg-white hover:bg-paper'}`}
                  onClick={() => onChoose(isChosen ? null : voucher)}
                >
                  <span>
                    <span className="font-bold">{voucher.code}</span>
                    <br />
                    <span className="text-sm">{voucher.title || `Giảm ${voucherAmount(voucher)}`}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">
                    −{formatPrice(discount)}
                    {isChosen && <span className="block text-right text-sm font-medium">Đang dùng</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-2 text-muted">Chưa có voucher nào dùng được cho giỏ này.</p>
      )}
      {others.length > 0 && (
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer py-2 font-medium underline underline-offset-4">Chưa dùng được ({others.length})</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {others.map(({ voucher, reason }) => (
              <li key={voucher.code}>{reason}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
