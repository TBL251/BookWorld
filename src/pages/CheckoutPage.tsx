import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PriceSummary } from '../components/shop/PriceSummary'
import { RecipientFields } from '../components/shop/RecipientFields'
import { readRecipient } from '../components/shop/readRecipient'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { findTier } from '../data/membership'
import { isRemote } from '../lib/supabase'
import { cartHasShortage, cartPrice, type RecipientErrors } from '../services/orders'
import { formatNumber, formatPrice, normalizeCode } from '../services/pricing'

const sample = { name: 'Nguyễn Văn Thử', phone: '0900 000 000', address: '1 Đường Minh Họa, Hà Nội' }

const newOrderId = () => `BW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

export function CheckoutPage() {
  const { state, submitOrder, setCartOpen } = useShop()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const [orderId] = useState(newOrderId)
  const [codeInput, setCodeInput] = useState('')
  const [code, setCode] = useState('')
  const [usePoints, setUsePoints] = useState(false)
  const [sending, setSending] = useState(false)
  const [errors, setErrors] = useState<RecipientErrors>({})
  const [orderError, setOrderError] = useState('')

  const { codeError, ...price } = cartPrice(state, code, usePoints)
  const { account } = state
  const redeemable = cartPrice(state, code, true)
  const lines = state.cart.map(({ bookId, quantity }) => {
    const book = findBook(bookId)!
    return { bookId, quantity, title: book.title, unitPrice: book.price }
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
      code,
      usePoints,
      expectedTotal: price.total,
    })
    setSending(false)
    if (result.ok) navigate(`/order/${result.order.id}`, { replace: true })
    else setOrderError(result.error)
  }

  const fillSample = () => {
    for (const [name, value] of Object.entries(sample)) {
      formRef.current!.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = value
    }
    setErrors({})
  }

  return (
    <section className="container-page pt-10 pb-24">
      <title>Đặt hàng | BookWorld</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Đặt hàng
      </h1>

      {lines.length === 0 ? (
        <>
          <p className="mt-4">{orderError || 'Giỏ hàng đang trống nên chưa có gì để đặt.'}</p>
          <Link to="/store" className="text-link mt-2">
            Chọn sách ở cửa hàng
          </Link>
        </>
      ) : (
        <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[1.2fr_1fr]">
          <form ref={formRef} noValidate onSubmit={submit}>
            <div className="border-l-8 border-highlight bg-white p-4">
              <p>Đây là đơn minh họa: không giao hàng và không thu tiền. Đừng nhập thông tin cá nhân thật.</p>
              <button type="button" className="text-link" onClick={fillSample}>
                Điền thông tin mẫu
              </button>
            </div>
            {/* A new key refills the fields when the account changes. */}
            <RecipientFields key={state.accountId} errors={errors} defaults={account?.profile} withNote />
            <div role="alert">
              {(orderError || cartHasShortage(state)) && (
                <p className="mt-6 font-medium text-error">
                  {orderError || 'Một số sách không còn đủ số lượng.'}{' '}
                  <button type="button" className="min-h-11 underline" onClick={() => setCartOpen(true)}>
                    Mở giỏ hàng
                  </button>
                </p>
              )}
            </div>
            <button type="submit" className="button mt-8" disabled={sending}>
              <span className="bw-fold">{sending ? 'Đang gửi…' : 'Xác nhận đơn minh họa'}</span>
            </button>
          </form>

          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Đơn của bạn</h2>
            <PriceSummary lines={lines} price={price} code={normalizeCode(code)} />
            {account ? (
              <div className="mt-6">
                <p>
                  Gói {findTier(account.tier).name}: đơn này nhận {formatNumber(price.pointsEarned)} điểm.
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
            ) : (
              <p className="mt-6 text-muted">
                Bạn đang mua với tư cách khách.{' '}
                <Link to="/account" className="font-bold text-ink underline underline-offset-4">
                  {isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}
                </Link>{' '}
                để thử giá thành viên và điểm.
              </p>
            )}
            <form
              className="mt-8"
              onSubmit={(event) => {
                event.preventDefault()
                setCode(codeInput)
                setOrderError('')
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
                {codeError ?? (price.codeDiscount > 0 && `Đã áp dụng ${normalizeCode(code)}.`)}
              </p>
              <p className="text-sm text-muted">
                Thử BOOK10 (giảm 10%, tối đa 50.000đ) hoặc NEWMEMBER (giảm 30.000đ cho đơn đầu tiên từ 150.000đ).
              </p>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
