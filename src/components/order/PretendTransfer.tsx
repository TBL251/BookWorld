import { useState } from 'react'
import { formatPrice } from '../../services/pricing'

const SIZE = 21

function makeDots(seed: string) {
  let state = [...seed].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
  return Array.from({ length: SIZE * SIZE }, () => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0
    return state % 65_536 > 32_768
  })
}

/** Looks like a QR code but holds nothing: it has no corner marks, so no app can read it. */
function PretendQr({ seed }: { seed: string }) {
  const dots = makeDots(seed)
  return (
    <svg viewBox={`-1 -1 ${SIZE + 2} ${SIZE + 2}`} role="img" aria-label="Mã QR minh họa, không quét được" className="w-44 shrink-0 bg-white">
      {dots.map((dark, index) => dark && <rect key={index} x={index % SIZE} y={Math.floor(index / SIZE)} width="1" height="1" fill="#14162b" />)}
      <rect x="2" y="7.5" width="17" height="6" fill="#e3ff3b" />
      <text x={SIZE / 2} y="11.6" textAnchor="middle" fontSize="3" fontWeight="800" fill="#14162b">
        MINH HỌA
      </text>
    </svg>
  )
}

interface PretendTransferProps {
  /** Written as the content of the transfer. */
  id: string
  amount: number
  onPay: () => Promise<unknown>
}

/** The pretend bank transfer of an order or a membership. Without an amount only the button is left. */
export function PretendTransfer({ id, amount, onPay }: PretendTransferProps) {
  const [sending, setSending] = useState(false)

  return (
    <section aria-label="Chuyển khoản mô phỏng" className="mt-8 flex flex-wrap items-center gap-6 bg-indigo p-6 text-paper" data-theme="dark">
      {amount > 0 && <PretendQr seed={id} />}
      <div className="min-w-60 flex-1">
        <h2 className="text-2xl font-extrabold tracking-tight">{amount > 0 ? `Chuyển khoản ${formatPrice(amount)}` : 'Không phải trả thêm'}</h2>
        <p className="mt-1">Nội dung: {id}</p>
        {amount > 0 && (
          <p className="mt-2 text-sm text-soft">Mã này không quét được và không có tài khoản nào nhận tiền. Bấm nút dưới để giả làm đã chuyển.</p>
        )}
        <button
          type="button"
          className="button mt-4 max-sm:w-full [&>span]:px-4 [&>span]:py-3"
          disabled={sending}
          onClick={async () => {
            setSending(true)
            await onPay()
            setSending(false)
          }}
        >
          <span className="bw-fold">{sending ? 'Đang ghi nhận…' : amount > 0 ? 'Xác nhận đã chuyển (mô phỏng)' : 'Xác nhận đổi gói'}</span>
        </button>
      </div>
    </section>
  )
}
