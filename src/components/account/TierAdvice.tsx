import { findTier } from '../../data/membership'
import type { useTierAdvice } from '../../hooks/useTierAdvice'
import { isRemote } from '../../lib/supabase'
import { formatPrice } from '../../services/pricing'

const MOST_BOOKS = 6
const MOST_ORDERS = 3
const upTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1)

/** Asks how someone buys, and says which tier pays for it. */
export function TierAdvice({ advice, count, setCount, orders, setOrders, zone, zones, setZoneId, price, firstMonth, failed }: ReturnType<typeof useTierAdvice>) {
  return (
    <section aria-labelledby="advice" className="container-page mt-6">
      <h2 id="advice" className="text-2xl font-extrabold tracking-tight">
        Gói nào lợi cho bạn?
      </h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:max-w-4xl">
        <label className="font-medium">
          Mỗi tháng mua
          <select className="field mt-1" value={count} onChange={(event) => setCount(Number(event.target.value))}>
            <option value={0}>Chọn số cuốn</option>
            {upTo(MOST_BOOKS).map((number) => (
              <option key={number} value={number}>
                {number} cuốn
              </option>
            ))}
          </select>
        </label>
        <label className="font-medium">
          Chia thành
          <select className="field mt-1" value={orders} onChange={(event) => setOrders(Number(event.target.value))}>
            {/* An order has at least one book. */}
            {upTo(Math.min(MOST_ORDERS, count || 1)).map((number) => (
              <option key={number} value={number}>
                {number} đơn
              </option>
            ))}
          </select>
        </label>
        {isRemote && (
          <label className="font-medium">
            Giao tới
            <select className="field mt-1" value={zone?.id ?? ''} disabled={!zone} onChange={(event) => setZoneId(event.target.value)}>
              {zones.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {/* Room for the answer, so that the tiers below stay where they are. */}
      <div role="status" className="mt-3 min-h-20 max-w-[47.3em] sm:min-h-14">
        {advice ? (
          <>
            <p className="font-bold">
              {advice.best === 'free' ? 'Với cách mua này, gói Free là đủ.' : `Hợp với bạn nhất: gói ${findTier(advice.best).name}.`}
            </p>
            <p className="text-sm">
              So với gói Free, đã trừ tiền gói, nếu dùng voucher. Tính theo giá sách trung bình {formatPrice(price)}
              {isRemote ? '' : ', chưa gồm phí giao'}
              {firstMonth && `; tính cho tháng đầu, đã kể mã ${firstMonth} cho đơn đầu tiên`}.
            </p>
          </>
        ) : count > 0 ? (
          <p>{failed ? 'Chưa tải được phí giao và voucher nên chưa tính được. Kiểm tra mạng rồi tải lại trang.' : 'Đang tải phí giao và voucher…'}</p>
        ) : (
          <p className="text-sm">Chọn số cuốn để thấy mỗi gói tiết kiệm được bao nhiêu.</p>
        )}
      </div>
    </section>
  )
}
