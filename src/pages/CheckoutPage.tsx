import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PriceSummary } from '../components/shop/PriceSummary'
import { RecipientFields } from '../components/shop/RecipientFields'
import { SignInForCart } from '../components/shop/SignInForCart'
import { VoucherPicker } from '../components/shop/VoucherPicker'
import { readRecipient } from '../components/shop/readRecipient'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { findTier } from '../data/membership'
import { useShipping } from '../hooks/useShipping'
import { isRemote } from '../lib/supabase'
import { bookPrice } from '../services/flashSale'
import { cartExceedsSlots, cartHasShortage, cartPrice, cartTooBig, MAX_PER_ORDER, type RecipientErrors } from '../services/orders'
import { formatNumber, formatPrice, freeShippingFrom } from '../services/pricing'
import type { PaymentMethod, Promo } from '../types'

const sample = {
  name: 'Nguyễn Văn Thử',
  phone: '0900 000 000',
  ...(isRemote ? { ward: 'Phường Minh Họa', address: '1 Đường Minh Họa' } : { address: '1 Đường Minh Họa, Hà Nội' }),
}

const payments = [
  { id: 'cod', name: 'Trả tiền khi nhận hàng (COD)', description: 'Mô phỏng: không ai tới thu tiền.' },
  { id: 'qr', name: 'Chuyển khoản QR (mô phỏng)', description: 'Đặt xong sẽ thấy mã QR minh họa, không chuyển tiền thật.' },
] as const

const newOrderId = () => `BW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

export function CheckoutPage() {
  const { state, checkPromo, submitOrder, setCartOpen } = useShop()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const [orderId] = useState(newOrderId)
  const [codeInput, setCodeInput] = useState('')
  const [promo, setPromo] = useState<Promo | null>(null)
  const [promoError, setPromoError] = useState('')
  const [checking, setChecking] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod')
  const [chosen, setChosen] = useState<{ accountId: string | null; provinceId: string } | null>(null)
  const chooseProvince = (provinceId: string) => setChosen({ accountId: state.accountId, provinceId })
  const { shipping } = useShipping()
  const [usePoints, setUsePoints] = useState(false)
  const [sending, setSending] = useState(false)
  const [errors, setErrors] = useState<RecipientErrors>({})
  const [orderError, setOrderError] = useState('')

  const { account } = state
  const provinceId = chosen?.accountId === state.accountId ? chosen.provinceId : account?.profile.provinceId
  const zone = shipping?.zones.find(({ id }) => id === shipping.provinces.find((item) => item.id === provinceId)?.zoneId)
  const { codeError = promoError, ...price } = cartPrice(state, { promo, usePoints, zone })
  const redeemable = cartPrice(state, { promo, usePoints: true, zone })
  // Free delivery does not look at codes and points.
  const goods = price.subtotal - price.memberDiscount
  const freeFrom = zone && freeShippingFrom(zone, account ? findTier(account.tier).freeShipShare : 100)
  const lines = state.cart.map(({ bookId, quantity }) => {
    const book = findBook(bookId)!
    const unitPrice = bookPrice(state, book)
    return { bookId, quantity, title: book.title, unitPrice, listPrice: unitPrice < book.price ? book.price : null }
  })

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { recipient, errors: found, valid } = readRecipient(event.currentTarget)
    setErrors(found)
    setOrderError('')
    if (!valid) return

    setSending(true)
    const result = await submitOrder({
      id: orderId,
      createdAt: new Date().toISOString(),
      recipient,
      promo: codeError ? null : promo,
      usePoints,
      paymentMethod,
      expectedTotal: price.total,
    })
    setSending(false)
    if (result.ok) navigate(`/order/${result.order.id}`, { replace: true })
    else setOrderError(result.error)
  }

  const applyCode = async () => {
    setPromo(null)
    setPromoError('')
    setOrderError('')
    if (!codeInput.trim()) return
    setChecking(true)
    const result = await checkPromo(codeInput, price.subtotal)
    setChecking(false)
    if (result.ok) setPromo(result.promo)
    else setPromoError(result.error)
  }

  const fillSample = () => {
    for (const [name, value] of Object.entries(sample)) {
      formRef.current!.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = value
    }
    chooseProvince('ha-noi')
    setErrors({})
  }

  return (
    <section className="container-page pt-10 pb-24">
      <title>Đặt hàng | BookWorld</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Đặt hàng
      </h1>

      {!account ? (
        <div className="mt-4">
          <SignInForCart reason="để đặt hàng" />
        </div>
      ) : lines.length === 0 ? (
        <>
          <p className="mt-4">{orderError || 'Giỏ hàng đang trống nên chưa có gì để đặt.'}</p>
          <Link to="/store" className="text-link mt-2">
            Chọn sách ở cửa hàng
          </Link>
        </>
      ) : (
        // A key, or the box of the line about loading grows into this one, which counts as a jump of the whole page.
        <div key="form" className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[1.2fr_1fr]">
          <form ref={formRef} noValidate onSubmit={submit}>
            <div className="border-l-8 border-highlight bg-white p-4">
              <p>Đây là đơn minh họa: không giao hàng và không thu tiền. Đừng nhập thông tin cá nhân thật.</p>
              {/* Not over an address that is there already. */}
              {!account.profile.address && (
                <button type="button" className="text-link" onClick={fillSample}>
                  Điền thông tin mẫu
                </button>
              )}
            </div>
            {/* A new key refills the fields when the account changes. */}
            <RecipientFields
              key={state.accountId}
              errors={errors}
              defaults={account.profile}
              withNote
              provinceId={provinceId ?? ''}
              onProvince={chooseProvince}
            />
            {isRemote && (
              <>
                {zone && (
                  <p role="status" className="mt-4 border-l-8 border-highlight bg-white p-4">
                    Giao tới {zone.name}: {price.shippingFee ? formatPrice(price.shippingFee) : 'miễn phí'}, nhận sau {zone.daysMin}–{zone.daysMax} ngày (mô
                    phỏng).{goods < freeFrom! && ` Mua thêm ${formatPrice(freeFrom! - goods)} để được miễn phí giao.`}
                  </p>
                )}
                <fieldset className="mt-8">
                  <legend className="text-2xl font-extrabold tracking-tight">Cách thanh toán</legend>
                  {payments.map(({ id, name, description }) => (
                    <label key={id} className="mt-3 flex min-h-11 items-start gap-3">
                      <input
                        type="radio"
                        name="payment"
                        className="mt-1 size-5 shrink-0 accent-ink"
                        checked={paymentMethod === id}
                        onChange={() => setPaymentMethod(id)}
                      />
                      <span>
                        <span className="font-bold">{name}</span>
                        <br />
                        <span className="text-muted">{description}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              </>
            )}
            <div role="alert">
              {(orderError || cartHasShortage(state) || cartExceedsSlots(state) || cartTooBig(state)) && (
                <p className="mt-6 font-medium text-error">
                  {orderError ||
                    (cartHasShortage(state)
                      ? 'Một số sách không còn bán hoặc không đủ số lượng.'
                      : cartExceedsSlots(state)
                        ? 'Một số sách vượt số suất giá flash sale.'
                        : `Mỗi đơn có tối đa ${MAX_PER_ORDER} cuốn. Bớt sách trong giỏ, phần còn lại đặt thành đơn khác.`)}{' '}
                  <button type="button" className="min-h-11 underline" onClick={() => setCartOpen(true)}>
                    Mở giỏ hàng
                  </button>
                </p>
              )}
            </div>
            {/* On narrow screens the summary comes after this button. */}
            <p className="mt-8 flex flex-wrap items-center gap-x-6 text-xl font-extrabold lg:hidden">
              Tổng cộng {formatPrice(price.total)}
              <a href="#voucher" className="text-link text-base">
                Chọn voucher
              </a>
            </p>
            <button type="submit" className="button mt-3 lg:mt-8" disabled={sending}>
              <span className="bw-fold">{sending ? 'Đang gửi…' : 'Xác nhận đơn minh họa'}</span>
            </button>
          </form>

          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Đơn của bạn</h2>
            <PriceSummary lines={lines} price={price} code={promo?.code ?? ''} feeUnknown={isRemote && !zone} />
            {isRemote && !zone && <p className="mt-2 text-sm text-muted">Chọn tỉnh, thành phố để tính phí giao.</p>}
            <div className="mt-6">
              <p>
                Gói {findTier(account.tier).name}: đơn này nhận {formatNumber(price.pointsEarned)} điểm{isRemote && ' khi giao thành công'}.
              </p>
              {redeemable.pointsUsed > 0 ? (
                <label className="mt-1 flex min-h-11 items-center gap-3 font-medium">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-ink"
                    checked={usePoints}
                    onChange={(event) => setUsePoints(event.target.checked)}
                  />
                  Đổi {formatNumber(redeemable.pointsUsed)} điểm để giảm {formatPrice(redeemable.pointsDiscount)}
                </label>
              ) : (
                <p className="text-sm text-muted">
                  Bạn có {formatNumber(account.points)} điểm. Cần từ 100 điểm và đơn từ 5.000đ để đổi.
                </p>
              )}
            </div>
            {/* Clear of the header that stays on top. */}
            <div id="voucher" className="scroll-mt-20" />
            <VoucherPicker
              chosen={promo?.code}
              onChoose={(voucher) => {
                setPromo(voucher)
                setCodeInput('')
                setPromoError('')
                setOrderError('')
              }}
            />
            <form
              className="mt-6"
              onSubmit={(event) => {
                event.preventDefault()
                void applyCode()
              }}
            >
              <label htmlFor="code" className="font-medium">
                Mã giảm giá
              </label>
              <div className="mt-1 flex gap-3">
                <input
                  id="code"
                  className="field uppercase"
                  value={codeInput}
                  autoComplete="off"
                  aria-invalid={codeError ? true : undefined}
                  aria-describedby="code-status"
                  onChange={(event) => setCodeInput(event.target.value)}
                />
                <button type="submit" className="min-h-12 shrink-0 border-[1.5px] border-ink px-5 font-bold hover:bg-white">
                  Áp dụng
                </button>
              </div>
              <p id="code-status" role="status" className={`mt-1 min-h-6 text-sm font-medium ${codeError ? 'text-error' : ''}`}>
                {checking ? 'Đang kiểm tra mã…' : codeError || (price.codeDiscount > 0 && `Đã áp dụng ${promo!.code}.`)}
              </p>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
